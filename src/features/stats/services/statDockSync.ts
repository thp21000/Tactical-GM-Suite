import {readPreferences} from "../../../core/storage/preferences";
import {translate} from "../../../i18n/translate";
import {trackerDisplayName} from "./statPresetNames";
import OBR, { type Item } from "@owlbear-rodeo/sdk";
import { isObrReady } from "../../../core/obr/obrReady";
import type { StatTrackedToken, StatTrackerVisibility } from "../statTypes";
import { STAT_OVERLAY_KIND, STAT_OVERLAY_METADATA_KEY, type StatOverlayObrMetadata } from "./statTokenOverlayObrAdapter";
import { createOverlayId } from "./statTokenOverlayPlan";
import { getStatRoomSettings } from "./statRoomSettings";
import { createTokenSyncPayloadsByVisibility,type StatTokenSyncPayload } from "./statTokenSync";
import {partitionOverlayItems} from "./statOverlayAudience";
import {nameDockToken,needsNameDock} from "./statNameDockModel";
import { readEmbeddedStatToken } from "./statTokenSceneLinks";
import { dockLayout, audienceOrigins, tokenScale, tokenNamePosition, type PreparedAudience, type DockTextMeasure } from "./statDockLayout";
import { createDockTextMeasure, resolveDockTextMeasure, type DockTextRequest } from "./statDockTextMeasure";
import { audienceItems, prepareTokenName, tokenNameItems } from "./statDockRender";
import { planDockChanges, dockItemId, describeDockError, DOCK_ITEM_ID_MAX_LENGTH } from "./statDockReconcile";

export type StatOverlayObrManualAction = "create-or-update" | "delete";
export type StatOverlayObrSyncStatus =
  | "created"
  | "updated"
  | "deleted"
  | "not-found"
  | "not-ready"
  | "unavailable"
  | "error";

export type StatOverlayObrSyncResult = {
  status: StatOverlayObrSyncStatus;
  action: StatOverlayObrManualAction;
  message: string;
  overlayId?: string;
  sourceItemId?: string;
};

export type StatOverlayObrExistingOverlay = {
  item: Item;
  metadata: StatOverlayObrMetadata;
};

type OverlayItemsApi = Pick<
  typeof OBR.scene.items,
  "addItems" | "deleteItems" | "getItems"
>;

const tr=(key:string,params?:Record<string,string|number>)=>translate(readPreferences().language,key,params);
const AUDIENCES: StatTrackerVisibility[] = ["public", "private", "gm"];

function createResult(
  action: StatOverlayObrManualAction,
  status: StatOverlayObrSyncStatus,
  message: string,
  details?: Pick<StatOverlayObrSyncResult, "overlayId" | "sourceItemId">,
): StatOverlayObrSyncResult {
  return { action, status, message, ...details };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isVisibility(value: unknown): value is StatTrackerVisibility {
  return value === "public" || value === "private" || value === "gm";
}

function readOverlayMetadata(item: Item): StatOverlayObrMetadata | undefined {
  const value = item.metadata?.[STAT_OVERLAY_METADATA_KEY];
  if (!isRecord(value)) return undefined;
  if (
    value.kind !== STAT_OVERLAY_KIND ||
    typeof value.tokenId !== "string" ||
    typeof value.sourceItemId !== "string" ||
    typeof value.overlayId !== "string" ||
    typeof value.updatedAt !== "string" ||
    !isVisibility(value.visibility)
  ) {
    return undefined;
  }
  return {
    kind: STAT_OVERLAY_KIND,
    tokenId: value.tokenId,
    sourceItemId: value.sourceItemId,
    overlayId: value.overlayId,
    updatedAt: value.updatedAt,
    visibility: value.visibility,
  };
}

function matchesTokenOverlay(
  item: Item,
  token: StatTrackedToken,
  visibility?: StatTrackerVisibility,
): boolean {
  const metadata = readOverlayMetadata(item);
  return Boolean(
    metadata &&
      token.sourceItemId &&
      metadata.sourceItemId === token.sourceItemId &&
      (!visibility || metadata.visibility === visibility),
  );
}

function getAudienceApi(visibility: StatTrackerVisibility): OverlayItemsApi {
  return visibility === "public" ? OBR.scene.items : OBR.scene.local;
}

async function canCurrentPlayerManageOverlays(): Promise<boolean> {
  try {
    return (await OBR.player.getRole()) === "GM";
  } catch {
    return false;
  }
}

function canUseDockOverlaySync(): boolean {
  return Boolean(
    OBR.isAvailable &&
      isObrReady() &&
      typeof OBR.scene?.items?.getItems === "function" &&
      typeof OBR.scene.items.getItemBounds === "function" &&
      typeof OBR.scene.items.addItems === "function" &&
      typeof OBR.scene.items.deleteItems === "function" &&
      typeof OBR.scene.grid?.getDpi === "function" &&
      typeof OBR.scene.local?.getItems === "function" &&
      typeof OBR.scene.local.addItems === "function" &&
      typeof OBR.scene.local.deleteItems === "function",
  );
}

export function canUseObrOverlaySync(): boolean {
  return canUseDockOverlaySync();
}


function prepareAudience(
  token: StatTrackedToken,
  visibility: StatTrackerVisibility,
  scale: number,
  measure: DockTextMeasure,
  payload:StatTokenSyncPayload,
): PreparedAudience {
  if (!payload.sourceItemId || payload.status !== "ready") {
    return { visibility, payload };
  }
  const overlayId = createOverlayId(payload.sourceItemId, visibility);
  return {
    visibility,
    payload,
    layout: dockLayout(payload, scale, measure),
    metadata: {
      kind: STAT_OVERLAY_KIND,
      tokenId: token.id,
      sourceItemId: payload.sourceItemId,
      overlayId,
      updatedAt: token.updatedAt,
      visibility,
    },
  };
}



function getElement(item: Item): string {
  const data = item.metadata?.[STAT_OVERLAY_METADATA_KEY];
  return isRecord(data) && typeof data.element === "string" ? data.element : item.id;
}

async function findOverlays(token: StatTrackedToken, visibility: StatTrackerVisibility): Promise<StatOverlayObrExistingOverlay[]> {
  if (!token.sourceItemId) return [];
  const items = await getAudienceApi(visibility).getItems(item => matchesTokenOverlay(item, token, visibility));
  return items.flatMap(item => {
    const metadata = readOverlayMetadata(item);
    return metadata ? [{ item, metadata }] : [];
  });
}

export async function findExistingStatsOverlay(token: StatTrackedToken, visibility: StatTrackerVisibility = "public"): Promise<StatOverlayObrExistingOverlay | undefined> {
  if (!canUseDockOverlaySync()) return undefined;
  return (await findOverlays(token, visibility))[0];
}

// Same-origin embeds (background, popover and context menu) share Web Locks
// where available. A per-document queue is the fallback.
const queues = new Map<string, Promise<unknown>>();
function serialized<T>(key: string, work: () => Promise<T>): Promise<T> {
  const run = async () => {
    if (typeof navigator === "undefined" || !navigator.locks) return work();
    let started = false;
    try {
      return await navigator.locks.request("tactical-gm-suite:stat-dock:" + key, () => {
        started = true;
        return work();
      });
    } catch (error) {
      // Sandbox/storage policy can deny Web Locks; never retry a started write.
      if (started) throw error;
      return work();
    }
  };
  const next = (queues.get(key) ?? Promise.resolve()).catch(() => undefined).then(run);
  queues.set(key, next);
  void next.finally(() => { if (queues.get(key) === next) queues.delete(key); }).catch(() => undefined);
  return next;
}

function stamp(item: Item, center: { x: number; y: number }, dockSide: "top" | "bottom"): Item {
  const logical = item.id;
  const typed = item as Item & { text?: unknown; image?: unknown; grid?: unknown; commands?: unknown; style?: unknown };
  const pathData = item.type === "PATH" ? [typed.commands,typed.style] : [];
  const relative = [item.position.x - center.x, item.position.y - center.y].map(n => Math.round(n * 1000) / 1000);
  const id = dockItemId(logical, [item.type, item.name, relative, item.scale, item.rotation,
    item.layer, item.zIndex, typed.text, typed.image, typed.grid, ...pathData, dockSide]);
  const data=item.metadata[STAT_OVERLAY_METADATA_KEY] as Record<string,unknown>;
  return { ...item, id, metadata:{...item.metadata,[STAT_OVERLAY_METADATA_KEY]:{...data,dockSide}} };
}

async function readDockItems(token:StatTrackedToken){
  const [shared,local]=await Promise.all([
    OBR.scene.items.getItems(item=>matchesTokenOverlay(item,token)),
    OBR.scene.local.getItems(item=>matchesTokenOverlay(item,token)),
  ]);
  return partitionOverlayItems(shared,local,item=>readOverlayMetadata(item)?.visibility);
}
async function replaceAudienceItems(visibility: StatTrackerVisibility, desired: Item[],existing:Item[],valid:()=>boolean): Promise<{ created: number; deleted: number }> {
  const api = getAudienceApi(visibility);
  const changes = planDockChanges(existing, desired, getElement);
  // Remove trackers that are no longer public before any other operation.
  // For changed values keep the previous rendering until the new one is accepted.
  const early = visibility === "public" ? changes.removed : [];
  if (!valid())throw Error("Stat Dock: scene changed");
  if (early.length) await api.deleteItems(early);
  if (!valid())throw Error("Stat Dock: scene changed");
  if (changes.add.length) await api.addItems(changes.add);
  const late = [...changes.replaced, ...(visibility === "public" ? [] : changes.removed)];
  if (!valid())throw Error("Stat Dock: scene changed");
  if (late.length) await api.deleteItems(late);
  return { created: changes.add.length, deleted: early.length + late.length };
}

async function clearDock(token:StatTrackedToken,valid:()=>boolean=()=>true):Promise<number>{
 const existing=await readDockItems(token);
 const local=[...existing.private,...existing.gm];
 if(!valid())throw Error("Stat Dock: scene changed");
 if(existing.public.length)await OBR.scene.items.deleteItems(existing.public.map(item=>item.id));
 if(!valid())throw Error("Stat Dock: scene changed");
 if(local.length)await OBR.scene.local.deleteItems(local.map(item=>item.id));
 return existing.public.length+local.length;
}
async function syncDock(input: StatTrackedToken): Promise<StatOverlayObrSyncResult> {
  const action = "create-or-update";
  const sourceItemId = input.sourceItemId!;
  let stage = "lecture du token";
  const roomId=OBR.room.id;
  let changed=false;
  const offScene=OBR.scene.onReadyChange(()=>{changed=true;});
  const offRole=OBR.player.onChange(player=>{if(player.role!=="GM")changed=true;});
  const valid=()=>!changed&&OBR.room.id===roomId;
  try {
    if(!await canCurrentPlayerManageOverlays())return createResult(action,"unavailable",tr("stats.dock.gmOnly"),{sourceItemId});
    if (!(await OBR.scene.isReady())) return createResult(action, "not-ready", tr("stats.dock.sceneNotReady"), {sourceItemId});
    const [source] = await OBR.scene.items.getItems([sourceItemId]);
    const embedded = source && readEmbeddedStatToken(source);
    // A queued request must not overwrite a newer embedded profile.
    const canonical=nameDockToken(embedded??input);
    const language=readPreferences().language;
    const token={...canonical,trackers:canonical.trackers.map(tracker=>({...tracker,name:trackerDisplayName(tracker,(key,params)=>translate(language,key,params))}))};
    if (!source || !embedded || !needsNameDock(token) || source.visible===false) {
      stage = "retrait";
      const deleted = await clearDock(token,valid);
      return createResult(action, deleted ? "updated" : "not-ready", tr("stats.dock.removed"), {sourceItemId});
    }
    stage = "géométrie";
    const [bounds, sceneDpi, settings] = await Promise.all([
      OBR.scene.items.getItemBounds([sourceItemId]), OBR.scene.grid.getDpi(), getStatRoomSettings(),
    ]);
    if (!(sceneDpi > 0) || !Number.isFinite(sceneDpi)) throw new Error("DPI de scène invalide");
    const scale = tokenScale(bounds, sceneDpi);
    const fallback = createDockTextMeasure(scale);
    const requests: DockTextRequest[] = [];
    // Collect only the text actually displayed in the capped layouts.
    const payloads=createTokenSyncPayloadsByVisibility(token);
    const audiences = AUDIENCES.map(visibility => prepareAudience(token, visibility, scale, (text, fontSize, weight) => {
      requests.push({text, fontSize, weight});
      return fallback(text, fontSize, weight);
    },payloads[visibility]));
    const measure = await resolveDockTextMeasure(requests, scale, fallback);
    for (const audience of audiences) {
      if (audience.layout) audience.layout = dockLayout(audience.payload, scale, measure);
    }
    const origins = audienceOrigins(bounds, audiences, settings.tokenStatsPosition, scale);
    // Build everything before changing the scene.
    stage = "construction";
    const plans = audiences.map(audience => {
      const origin = origins.get(audience.visibility);
      const items = origin ? audienceItems(token, sourceItemId, audience, origin, scale, sceneDpi) : [];
      return {visibility: audience.visibility, items: items.map(item => stamp(item, bounds.center, settings.tokenStatsPosition))};
    });
    if (token.showNameOnToken === true && token.name.trim()) {
      // Never publish the name of a token hidden by either the scene or profile.
      const visibility: StatTrackerVisibility = token.isHiddenFromPlayers ? "gm" : "public";
      const plan = plans.find(candidate => candidate.visibility === visibility)!;
      const fontSize = Math.max(1, settings.tokenNameSize * scale);
      const visual = await prepareTokenName(token, settings, fontSize);
      const position = tokenNamePosition(bounds, audiences, origins, settings.tokenStatsPosition, settings.tokenNamePosition, scale, visual.height);
      const metadata: StatOverlayObrMetadata = {
        kind: STAT_OVERLAY_KIND, tokenId: token.id, sourceItemId,
        overlayId:createOverlayId(sourceItemId, visibility), updatedAt:token.updatedAt, visibility,
      };
      plan.items.push(...tokenNameItems(token,metadata,position,visual,sceneDpi).map(item=>stamp(item,bounds.center,settings.tokenNamePosition)));
    }
    // Validate the complete plan before any scene mutation.
    const ids = new Set<string>();
    for (const plan of plans) for (const item of plan.items) {
      if (!item.id || item.id.length > DOCK_ITEM_ID_MAX_LENGTH) {
        throw new Error("Identifiant Stat Dock invalide (" + item.id.length + " caractères)");
      }
      if (ids.has(item.id)) throw new Error("Identifiant Stat Dock dupliqué : " + item.id);
      ids.add(item.id);
    }
    // Re-read both physical collections once, after preparing the graphics.
    const existing=await readDockItems(token);
    if(!valid()||!await canCurrentPlayerManageOverlays())throw Error("Stat Dock: scene or role changed");
    let created = 0, deleted = 0, total = 0;
    for (const plan of plans) {
      stage = "synchronisation " + plan.visibility;
      const result = await replaceAudienceItems(plan.visibility, plan.items,existing[plan.visibility],valid);
      created += result.created; deleted += result.deleted; total += plan.items.length;
    }
    return createResult(action, total ? (created && !deleted ? "created" : "updated") : deleted ? "updated" : "not-ready",
      total ? tr("stats.dock.synced",{count:total}) : tr("stats.dock.noTrackers"), {sourceItemId});
  } catch (error) {
    console.error("[Tactical GM Suite / Stat Dock]", stage, sourceItemId, error);
    return createResult(action, "error", "Stat Dock (" + stage + ") : " + describeDockError(error), {sourceItemId});
  }finally{offScene();offRole();}
}

export async function createOrUpdateTokenOverlay(token: StatTrackedToken): Promise<StatOverlayObrSyncResult> {
  const action = "create-or-update";
  const sourceItemId = token.sourceItemId;
  if (!sourceItemId) return createResult(action, "not-ready", tr("stats.dock.unlinked"));
  if (!canUseDockOverlaySync()) return createResult(action, "unavailable", tr("stats.dock.unavailable"), {sourceItemId});
  if (!(await canCurrentPlayerManageOverlays())) return createResult(action, "unavailable", tr("stats.dock.gmOnly"), {sourceItemId});
  try { return await serialized(sourceItemId, () => syncDock(token)); }
  catch (error) { return createResult(action, "error", describeDockError(error), {sourceItemId}); }
}

export async function deleteTokenOverlay(token: StatTrackedToken): Promise<StatOverlayObrSyncResult> {
  const action = "delete";
  const sourceItemId = token.sourceItemId;
  if (!sourceItemId) return createResult(action, "not-ready", tr("stats.dock.unlinked"));
  if (!canUseDockOverlaySync()) return createResult(action, "unavailable", tr("stats.dock.unavailable"), {sourceItemId});
  if (!(await canCurrentPlayerManageOverlays())) return createResult(action, "unavailable", tr("stats.dock.gmOnly"), {sourceItemId});
  try {
    const roomId=OBR.room.id;
    return await serialized(sourceItemId, async () => {
      if(OBR.room.id!==roomId||!await canCurrentPlayerManageOverlays())return createResult(action,"unavailable",tr("stats.dock.gmOnly"),{sourceItemId});
      let changed=false;
      const offScene=OBR.scene.onReadyChange(()=>{changed=true;});
      const offRole=OBR.player.onChange(player=>{if(player.role!=="GM")changed=true;});
      let deleted:number;
      try{deleted=await clearDock(token,()=>!changed&&OBR.room.id===roomId);}finally{offScene();offRole();}
      return createResult(action, deleted ? "deleted" : "not-found", deleted ? tr("stats.dock.deleted") : tr("stats.dock.none"), {sourceItemId});
    });
  } catch (error) {
    console.error("[Tactical GM Suite / Stat Dock] suppression", sourceItemId, error);
    return createResult(action, "error", describeDockError(error), {sourceItemId});
  }
}
