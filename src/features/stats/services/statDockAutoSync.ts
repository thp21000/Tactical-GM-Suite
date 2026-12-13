import {subscribePlayerChange,subscribeSceneReady,subscribeSceneItems} from "../../../core/obr/sdkEvents";
import {readPreferences} from "../../../core/storage/preferences";
import {STORAGE_KEYS} from "../../../core/constants/ids";
import OBR, { type Item } from "@owlbear-rodeo/sdk";
import type { StatTrackedToken } from "../statTypes";
import {nameDockToken,needsNameDock} from "./statNameDockModel";
import { readEmbeddedStatToken } from "./statTokenSceneLinks";
import { createOrUpdateTokenOverlay } from "./statTokenOverlayObrSync";
import { dockGeometrySignature, dockTrackerSignature } from "./statDockReconcile";
import { tokenNameSettingsSignature } from "./statTokenNameSettings";
import { getStatRoomSettings, subscribeToStatRoomSettings } from "./statRoomSettings";

type Pending = { token: StatTrackedToken; remove: boolean };
const DEBOUNCE_MS=250;

// Permanent background observer: edits written from a player context menu are
// reflected by the GM even if the Stats popover is closed. Own overlay writes
// and condition-only changes do not change the signature.
export function setupStatDockAutoSync(): () => void {
  let disposed = false, running = false, ready = false, gm = false, generation = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let settingsSignature: string | undefined;
  let language=readPreferences().language;
  const previous = new Map<string, { token: StatTrackedToken; signature: string }>();
  const pending = new Map<string, Pending>();

  function schedule() {
    if (disposed || !ready || !gm || running || !pending.size) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { timer = undefined; void flush(); }, DEBOUNCE_MS);
  }

  async function flush() {
    if (running || disposed || !ready || !gm) return;
    running = true;
    const epoch = generation;
    try {
      while (!disposed && ready && generation === epoch && pending.size) {
        const [id, request] = pending.entries().next().value as [string, Pending];
        pending.delete(id);
        const result = await createOrUpdateTokenOverlay(request.token);
        if (result.status === "error") console.warn("[Tactical GM Suite / Stat Dock auto-sync]", result.message);
        // Bound automatic rebuild bursts; new notifications coalesce by source ID.
        if(pending.size)await new Promise<void>(resolve=>setTimeout(resolve,200));
      }
    } catch (error) {
      console.warn("[Tactical GM Suite / Stat Dock auto-sync]", error);
    } finally {
      running = false;
      schedule();
    }
  }

  function inspect(items: Item[]) {
    if (disposed || !ready || !gm) return;
    const present = new Set<string>();
    for (const item of items) {
      const embedded = readEmbeddedStatToken(item);
      if (!embedded || !needsNameDock(embedded)) continue;
      const token=nameDockToken(embedded);
      present.add(item.id);
      const signature = dockTrackerSignature(token) + "|" + dockGeometrySignature(item);
      if (previous.get(item.id)?.signature === signature) continue;
      previous.set(item.id, {token, signature});
      pending.set(item.id, {token, remove:false});
    }
    for (const [id, old] of previous) {
      if (present.has(id)) continue;
      previous.delete(id);
      pending.set(id, {token:old.token, remove:true});
    }
    schedule();
  }

  function reset() {
    generation++;
    ready = false;
    if (timer) clearTimeout(timer);
    timer = undefined;
    previous.clear();
    pending.clear();
  }

  async function refresh() {
    const epoch = generation;
    try {
      const [role, sceneReady, settings] = await Promise.all([OBR.player.getRole(), OBR.scene.isReady(), getStatRoomSettings()]);
      if (disposed || generation !== epoch) return;
      lastRole=role;gm = role === "GM"; ready = sceneReady; settingsSignature = tokenNameSettingsSignature(settings);
      if (!gm || !ready) return;
      const items = await OBR.scene.items.getItems();
      if (!disposed && generation === epoch) inspect(items);
    } catch (error) { console.warn("[Tactical GM Suite / Stat Dock initial sync]", error); }
  }

  const unsubItems = subscribeSceneItems(inspect);
  const unsubReady = subscribeSceneReady(next => {
    reset();
    if (next) void refresh();
  });
  let lastRole:string|undefined;
  const unsubRole=subscribePlayerChange(player=>{if(lastRole===player.role)return;lastRole=player.role;reset();gm=player.role==="GM";if(gm)void refresh();});
  const unsubSettings = subscribeToStatRoomSettings(settings => {
    const signature = tokenNameSettingsSignature(settings);
    if (!ready || !gm || settingsSignature === signature) return;
    settingsSignature = signature;
    for (const [id, value] of previous) pending.set(id,{token:value.token,remove:false});
    schedule();
  });
  const languageChanged=(event:StorageEvent)=>{
    if(event.key!==null&&event.key!==STORAGE_KEYS.PREFERENCES)return;
    const next=readPreferences().language;if(next===language)return;language=next;
    if(!ready||!gm)return;
    for(const [id,value] of previous)pending.set(id,{token:value.token,remove:false});
    schedule();
  };
  window.addEventListener("storage",languageChanged);
  void refresh();
  return () => { disposed = true; reset(); unsubItems(); unsubReady(); unsubRole(); unsubSettings();window.removeEventListener("storage",languageChanged); };
}
