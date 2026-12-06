import {effectiveOverlayAudience} from "./statOverlayAudience";
import OBR, {
  buildImage,
  isImage,
  type BoundingBox,
  type Image,
  type Item,
  type Vector2,
} from "@owlbear-rodeo/sdk";
import { EXTENSION_ID } from "../../../core/constants/ids";
import { isObrReady } from "../../../core/obr/obrReady";
import type {
  StatTokenCondition,
  StatTrackedToken,
  StatTrackerVisibility,
} from "../statTypes";
import { conditionBadgeScale, conditionBadgePositions, type OccupiedSides } from "./statConditionBadgeLayout";
import { occupiedDockSides, dockOverlaySource } from "./statDockOccupancy";
import { getStatRoomSettings } from "./statRoomSettings";
import { readEmbeddedStatToken } from "./statTokenSceneLinks";
import { getConditionSceneAssetUrl } from "./statConditionAssets";
import { getConditionDisplayName } from "./statConditionContextActions";

export const STAT_CONDITION_OVERLAY_METADATA_KEY = `${EXTENSION_ID}/stats-condition-overlay`;
export const STAT_CONDITION_OVERLAY_KIND = "stats-condition-badge";

export type StatConditionOverlayAction = "create-or-update" | "delete";
export type StatConditionOverlayStatus =
  | "created"
  | "updated"
  | "deleted"
  | "not-found"
  | "not-ready"
  | "unavailable"
  | "error";

export type StatConditionOverlaySyncResult = {
  status: StatConditionOverlayStatus;
  action: StatConditionOverlayAction;
  message: string;
  sourceItemId?: string;
};

const CONDITION_IMAGE_LOGICAL_SIZE = 1024;
type BadgeRole = "icon" | "level";
type ConditionBadgeMetadata = {
  kind: typeof STAT_CONDITION_OVERLAY_KIND;
  tokenId: string;
  sourceItemId: string;
  conditionId: string;
  visibility: StatTrackerVisibility;
  role: BadgeRole;
  updatedAt: string;
};

type OverlayItemsApi = Pick<
  typeof OBR.scene.items,
  "addItems" | "deleteItems" | "getItems" | "updateItems"
>;

type BadgePlacement = {
  condition: StatTokenCondition;
  position: Vector2;
  scale: number;
  visibility: StatTrackerVisibility;
};

type DesiredBadgeItem = Image;

function createResult(
  action: StatConditionOverlayAction,
  status: StatConditionOverlayStatus,
  message: string,
  token: StatTrackedToken,
): StatConditionOverlaySyncResult {
  return { action, status, message, sourceItemId: token.sourceItemId };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isVisibility(value: unknown): value is StatTrackerVisibility {
  return value === "public" || value === "private" || value === "gm";
}

function readMetadata(item: Item): ConditionBadgeMetadata | undefined {
  const value = item.metadata?.[STAT_CONDITION_OVERLAY_METADATA_KEY];
  if (!isRecord(value)) return undefined;
  if (
    value.kind !== STAT_CONDITION_OVERLAY_KIND ||
    typeof value.tokenId !== "string" ||
    typeof value.sourceItemId !== "string" ||
    typeof value.conditionId !== "string" ||
    typeof value.updatedAt !== "string" ||
    !isVisibility(value.visibility)
  ) {
    return undefined;
  }

  return {
    kind: STAT_CONDITION_OVERLAY_KIND,
    tokenId: value.tokenId,
    sourceItemId: value.sourceItemId,
    conditionId: value.conditionId,
    visibility: value.visibility,
    // Keep reading the old level role so a sync can delete stale level labels
    // already present in a room after this release.
    role: value.role === "level" ? "level" : "icon",
    updatedAt: value.updatedAt,
  };
}

function matchesTokenOverlay(item: Item, token: StatTrackedToken): boolean {
  const metadata = readMetadata(item);
  return Boolean(
    metadata &&
      token.sourceItemId &&
      metadata.sourceItemId === token.sourceItemId,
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

function canUseConditionOverlaySync(): boolean {
  return Boolean(
    OBR.isAvailable &&
      isObrReady() &&
      typeof OBR.scene?.items?.getItems === "function" &&
      typeof OBR.scene.items.getItemBounds === "function" &&
      typeof OBR.scene.items.addItems === "function" &&
      typeof OBR.scene.items.updateItems === "function" &&
      typeof OBR.scene.items.deleteItems === "function" &&
      typeof OBR.scene.grid?.getDpi === "function" &&
      typeof OBR.scene.local?.getItems === "function" &&
      typeof OBR.scene.local.addItems === "function" &&
      typeof OBR.scene.local.updateItems === "function" &&
      typeof OBR.scene.local.deleteItems === "function",
  );
}

function getSortedConditions(token: StatTrackedToken): StatTokenCondition[] {
  return [...token.conditions].sort(
    (a, b) =>
      a.createdAt.localeCompare(b.createdAt) ||
      a.conditionId.localeCompare(b.conditionId),
  );
}

function createPlacements(token:StatTrackedToken,bounds:BoundingBox,sceneDpi:number,sides:OccupiedSides):BadgePlacement[]{
  const conditions=getSortedConditions(token);
  const scale=conditionBadgeScale(bounds,sceneDpi,sides);
  const positions=conditionBadgePositions(conditions.length,bounds,sceneDpi*scale,sides);
  return conditions.flatMap((condition,index)=>positions[index]?[{
    condition,position:positions[index],scale,visibility:effectiveOverlayAudience(token,condition.visibility??"public"),
  }]:[]);
}

function createBadgeId(
  token: StatTrackedToken,
  condition: StatTokenCondition,
  role: BadgeRole,
): string {
  return `tactical-gm-condition-badge-${token.sourceItemId}-${condition.id}-${role}`;
}

function createBadgeMetadata(
  token: StatTrackedToken,
  condition: StatTokenCondition,
  visibility:StatTrackerVisibility,
): ConditionBadgeMetadata {
  if (!token.sourceItemId) throw new Error("Token Owlbear non lié.");
  return {
    kind: STAT_CONDITION_OVERLAY_KIND,
    tokenId: token.id,
    sourceItemId: token.sourceItemId,
    conditionId: condition.conditionId,
    visibility,
    role: "icon",
    updatedAt: condition.updatedAt,
  };
}

function getConditionTooltip(condition: StatTokenCondition): string {
  return getConditionDisplayName(condition);
}

function buildConditionBadgeImage(
  token: StatTrackedToken,
  placement: BadgePlacement,
  assetUrl: string,
): Image {
  const { condition, position, scale } = placement;
  if (!token.sourceItemId) throw new Error("Token Owlbear non lié.");

  return buildImage(
    {
      width: CONDITION_IMAGE_LOGICAL_SIZE,
      height: CONDITION_IMAGE_LOGICAL_SIZE,
      url: assetUrl,
      mime: "image/png",
    },
    {
      dpi: CONDITION_IMAGE_LOGICAL_SIZE,
      offset: {
        x: CONDITION_IMAGE_LOGICAL_SIZE / 2,
        y: CONDITION_IMAGE_LOGICAL_SIZE / 2,
      },
    },
  )
    .id(createBadgeId(token, condition, "icon"))
    .name(getConditionTooltip(condition))
    .position(position)
    .rotation(0)
    .scale({ x: scale, y: scale })
    .layer("ATTACHMENT")
    .attachedTo(token.sourceItemId)
    .locked(true)
    .disableAutoZIndex(true)
    .disableAttachmentBehavior(["COPY", "ROTATION"])
    .metadata({
      [STAT_CONDITION_OVERLAY_METADATA_KEY]: createBadgeMetadata(token, condition,placement.visibility),
    })
    .build();
}

function buildDesiredItems(
  token: StatTrackedToken,
  placements: BadgePlacement[],
): DesiredBadgeItem[] {
  return placements.flatMap((placement) => {
    const assetUrl = getConditionSceneAssetUrl(placement.condition);
    if (!assetUrl) return [];
    return [buildConditionBadgeImage(token, placement, assetUrl)];
  });
}

async function getExistingItems(
  api: OverlayItemsApi,
  token: StatTrackedToken,
): Promise<Item[]> {
  return api.getItems((item) => matchesTokenOverlay(item, token));
}

function sameBadge(existing:Item,desired:DesiredBadgeItem,token:StatTrackedToken):boolean{
 return isImage(existing)&&
        Math.abs(existing.position.x-desired.position.x)<.001 &&
        Math.abs(existing.position.y-desired.position.y)<.001 &&
        Math.abs(existing.scale.x-desired.scale.x)<.00001 &&
        Math.abs(existing.scale.y-desired.scale.y)<.00001 &&
        existing.rotation===desired.rotation && existing.name===desired.name &&
        existing.image.url===desired.image.url &&
        readMetadata(existing)?.tokenId===token.id &&
        readMetadata(existing)?.visibility===readMetadata(desired)?.visibility;
}
async function syncApiItems(api:OverlayItemsApi,token:StatTrackedToken,desiredItems:DesiredBadgeItem[],existing:Item[],valid:()=>boolean):Promise<{created:number;updated:number;deleted:number}>{
 const byId=new Map(existing.map(i=>[i.id,i]));
 const desiredIds=new Set(desiredItems.map(i=>i.id));
 const remove=existing.filter(i=>!desiredIds.has(i.id)).map(i=>i.id);
 const add:DesiredBadgeItem[]=[],updates=new Map<string,DesiredBadgeItem>();
 for(const item of desiredItems){
  const old=byId.get(item.id);
  if(!old){add.push(item);continue;}
  if(sameBadge(old,item,token))continue;
  if(!isImage(old)){remove.push(old.id);add.push(item);continue;}
  updates.set(item.id,item);
 }
 if(!valid())throw Error("Conditions: scene changed");
 if(remove.length)await api.deleteItems(remove);
 if(!valid())throw Error("Conditions: scene changed");
 if(updates.size)await api.updateItems([...updates.keys()],drafts=>{
  for(const draft of drafts){
   const desired=updates.get(draft.id);
   if(!desired||!isImage(draft))continue;
   draft.name=desired.name;draft.image=desired.image;draft.grid=desired.grid;
   draft.position=desired.position;draft.rotation=desired.rotation;draft.scale=desired.scale;
   draft.layer=desired.layer;draft.attachedTo=desired.attachedTo;draft.locked=desired.locked;
   draft.disableAutoZIndex=desired.disableAutoZIndex;draft.disableAttachmentBehavior=desired.disableAttachmentBehavior;
   draft.metadata=desired.metadata;
  }
 });
 if(!valid())throw Error("Conditions: scene changed");
 if(add.length)await api.addItems(add);
 return {created:add.length,updated:updates.size,deleted:remove.length};
}

async function syncConditionOverlay(
  token: StatTrackedToken,
): Promise<StatConditionOverlaySyncResult> {
  if (!token.sourceItemId) {
    return createResult("create-or-update", "not-ready", "Token non lié à Owlbear.", token);
  }
  if (!canUseConditionOverlaySync()) {
    return createResult("create-or-update", "unavailable", "Affichage des conditions indisponible.", token);
  }
  if (!(await canCurrentPlayerManageOverlays())) {
    return createResult("create-or-update", "unavailable", "Action réservée au MJ.", token);
  }

  const roomId=OBR.room.id;let changed=false;
  const off=OBR.scene.onReadyChange(()=>{changed=true;});
  const offRole=OBR.player.onChange(player=>{if(player.role!=="GM")changed=true;});
  const valid=()=>!changed&&OBR.room.id===roomId;
  try {
    const sourceId=token.sourceItemId;
    // One read per physical collection supplies the canonical source,
    // occupancy and existing condition badges.
    const [shared,local]=await Promise.all([
      OBR.scene.items.getItems(item=>item.id===sourceId||dockOverlaySource(item)===sourceId||matchesTokenOverlay(item,token)),
      OBR.scene.local.getItems(item=>dockOverlaySource(item)===sourceId||matchesTokenOverlay(item,token)),
    ]);
    const source=shared.find(item=>item.id===sourceId),embedded=source&&readEmbeddedStatToken(source);
    const publicExisting=shared.filter(item=>matchesTokenOverlay(item,token)),localExisting=local.filter(item=>matchesTokenOverlay(item,token));
    if(!valid()||!await canCurrentPlayerManageOverlays())throw Error("Conditions: scene or role changed");
    if(!source||!embedded||source.visible===false){
      if(publicExisting.length)await OBR.scene.items.deleteItems(publicExisting.map(i=>i.id));
      if(!valid())throw Error("Conditions: scene changed");
      if(localExisting.length)await OBR.scene.local.deleteItems(localExisting.map(i=>i.id));
      return createResult("create-or-update","updated","Badges de conditions retirés.",token);
    }
    token=embedded;
    const [bounds, sceneDpi, settings] = await Promise.all([
      OBR.scene.items.getItemBounds([sourceId]), OBR.scene.grid.getDpi(), getStatRoomSettings(),
    ]);
    const publicDock=shared.filter(item=>dockOverlaySource(item)===sourceId),localDock=local.filter(item=>dockOverlaySource(item)===sourceId);
    if(!(sceneDpi>0)||!Number.isFinite(sceneDpi))throw new Error("DPI de scène invalide");
    const sides=occupiedDockSides([...publicDock,...localDock],settings).get(sourceId)??{top:false,bottom:false};
    const desired = buildDesiredItems(
      token,
      createPlacements(token, bounds, sceneDpi, sides),
    );
    const publicItems = desired.filter(
      (item) => readMetadata(item)?.visibility === "public",
    );
    const localItems = desired.filter(
      (item) => readMetadata(item)?.visibility !== "public",
    );
    if(!valid()||!await canCurrentPlayerManageOverlays())throw Error("Conditions: scene or role changed");
    // Remove public graphics before creating their local replacements.
    const publicResult=await syncApiItems(getAudienceApi("public"),token,publicItems,publicExisting,valid);
    const localResult=await syncApiItems(getAudienceApi("gm"),token,localItems,localExisting,valid);

    const created = publicResult.created + localResult.created;
    const deleted = publicResult.deleted + localResult.deleted;
    const conditionCount = token.conditions.length;

    if (conditionCount === 0) {
      return createResult(
        "create-or-update",
        deleted > 0 ? "updated" : "not-ready",
        deleted > 0 ? "Badges de conditions retirés." : "Aucune condition active.",
        token,
      );
    }

    return createResult(
      "create-or-update",
      created > 0 ? "created" : "updated",
      `${conditionCount} condition${conditionCount > 1 ? "s" : ""} affichée${conditionCount > 1 ? "s" : ""} sur la couronne du token.`,
      token,
    );
  } catch (error) {
    return createResult(
      "create-or-update",
      "error",
      error instanceof Error ? error.message : "Erreur pendant l’affichage des conditions.",
      token,
    );
  }finally{off();offRole();}
}

async function removeConditionOverlay(
  token: StatTrackedToken,
): Promise<StatConditionOverlaySyncResult> {
  if (!token.sourceItemId) {
    return createResult("delete", "not-ready", "Token non lié à Owlbear.", token);
  }
  if (!canUseConditionOverlaySync()) {
    return createResult("delete", "unavailable", "Affichage des conditions indisponible.", token);
  }

  if(!await canCurrentPlayerManageOverlays())return createResult("delete","unavailable","Action réservée au MJ.",token);
  const roomId=OBR.room.id;let changed=false;const off=OBR.scene.onReadyChange(()=>{changed=true;});
  const offRole=OBR.player.onChange(player=>{if(player.role!=="GM")changed=true;});
  const valid=()=>!changed&&OBR.room.id===roomId;
  try {
    const [publicItems, localItems] = await Promise.all([
      getExistingItems(OBR.scene.items, token),
      getExistingItems(OBR.scene.local, token),
    ]);
    if(!valid()||!await canCurrentPlayerManageOverlays())throw Error("Conditions: scene or role changed");
    if (publicItems.length > 0) {
      await OBR.scene.items.deleteItems(publicItems.map((item) => item.id));
    }
    if(!valid())throw Error("Conditions: scene changed");
    if (localItems.length > 0) {
      await OBR.scene.local.deleteItems(localItems.map((item) => item.id));
    }
    const deleted = publicItems.length + localItems.length;

    return createResult(
      "delete",
      deleted > 0 ? "deleted" : "not-found",
      deleted > 0 ? "Badges de conditions supprimés." : "Aucun badge de condition trouvé.",
      token,
    );
  } catch (error) {
    return createResult(
      "delete",
      "error",
      error instanceof Error ? error.message : "Erreur pendant la suppression des conditions.",
      token,
    );
  }finally{off();offRole();}
}

// All entry points (context menu, initiative and background) share one
// per-source queue; cross-frame Web Locks are used when available.
const queues=new Map<string,Promise<unknown>>();
function serialized<T>(key:string,work:()=>Promise<T>):Promise<T>{
  const run=async()=>{
    if(typeof navigator==="undefined"||!navigator.locks)return work();
    let started=false;
    try{return await navigator.locks.request("tactical-gm-suite:condition-overlay:"+key,()=>{
      started=true;return work();
    });}catch(error){if(started)throw error;return work();}
  };
  const next=(queues.get(key)??Promise.resolve()).catch(()=>undefined).then(run);
  queues.set(key,next);
  void next.finally(()=>{if(queues.get(key)===next)queues.delete(key);}).catch(()=>undefined);
  return next;
}
export function createOrUpdateTokenConditionOverlay(token:StatTrackedToken):Promise<StatConditionOverlaySyncResult>{
  return serialized(token.sourceItemId??token.id,()=>syncConditionOverlay(token));
}
export function deleteTokenConditionOverlay(token:StatTrackedToken):Promise<StatConditionOverlaySyncResult>{
  return serialized(token.sourceItemId??token.id,()=>removeConditionOverlay(token));
}
