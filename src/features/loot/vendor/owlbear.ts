import {createLootBroadcast,parseLootBroadcast,createLootReceiveGuard,publicLootSummary} from "../lootBroadcastPolicy";
import OBR from "@owlbear-rodeo/sdk";
import {readPreferences} from "../../../core/storage/preferences";
import type {
  OwlbearPlayerRole,
  OwlbearRoomState,
  ValidatedRollSummary,
} from "./types";

const LOCAL_ROOM_STATE_KEY_PREFIX = "tgm-loot-room-state";
const LOCAL_ROOM_STATE_EVENT = "tgm-loot-room-state-change";

const VALIDATED_ROLL_CHANNEL = "fr.quentin.tactical-gm-suite/loot/validated-roll";
const VALIDATED_ROLL_MODAL_ID = "fr.quentin.tactical-gm-suite/loot/validated-roll-modal";

const GAIN_MODAL_WIDTH = 760;
const GAIN_MODAL_HEIGHT = 640;

function getLocalRoomStateKey(): string {
  let roomId = "unknown";

  try {
    roomId = OBR.room.id ?? "unknown";
  } catch {
    // Owlbear may not be ready yet. Fall back to an isolated local key.
  }

  return `${LOCAL_ROOM_STATE_KEY_PREFIX}:${roomId}`;
}

function getCurrentLanguage(): "fr" | "en" {
  try {
    return readPreferences().language;
  } catch {
    return "fr";
  }
}

function localizeLegacyRollNotification(message: string): string {
  if (getCurrentLanguage() !== "en") {
    return message;
  }

  let localized = message;

  if (localized.startsWith("a validé un tirage")) {
    localized = localized.replace("a validé un tirage", "A roll was validated");
  } else {
    localized = localized.replace(" a validé un tirage", " validated a roll");
  }

  return localized.replace("aucun objet trouvé.", "no item found.");
}

export function waitForOwlbearReady(): Promise<void> {
  return new Promise((resolve) => {
    if (OBR.isReady) {
      resolve();
      return;
    }

    OBR.onReady(() => {
      resolve();
    });
  });
}

export async function getOwlbearRoomId(): Promise<string | null> {
  try {
    return OBR.room.id ?? null;
  } catch (error) {
    console.error("Impossible de lire l'identifiant de room Owlbear :", error);
    return null;
  }
}

export async function getOwlbearPlayerName(): Promise<string | null> {
  try {
    const name = await OBR.player.getName();
    return typeof name === "string" ? name : null;
  } catch (error) {
    console.error("Impossible de lire le nom du joueur Owlbear :", error);
    return null;
  }
}

export async function getOwlbearPlayerRole(): Promise<OwlbearPlayerRole> {
  try {
    const role = await OBR.player.getRole();

    if (role === "GM" || role === "PLAYER") {
      return role;
    }

    return "UNKNOWN";
  } catch (error) {
    console.error("Impossible de lire le rôle Owlbear :", error);
    return "UNKNOWN";
  }
}

export async function getRoomState(): Promise<OwlbearRoomState> {
  try {
    const rawState = localStorage.getItem(getLocalRoomStateKey());

    if (!rawState) {
      return {};
    }

    const state = JSON.parse(rawState) as unknown;

    if (!state || typeof state !== "object") {
      return {};
    }

    return state as OwlbearRoomState;
  } catch (error) {
    console.error("Impossible de lire l'état local de Loot Tables :", error);
    return {};
  }
}

export async function setRoomState(
  partialState: Partial<OwlbearRoomState>
): Promise<void> {
  try {
    const currentState = await getRoomState();
    const nextState: OwlbearRoomState = {
      ...currentState,
      ...partialState,
    };

    localStorage.setItem(getLocalRoomStateKey(), JSON.stringify(nextState));
    window.dispatchEvent(
      new CustomEvent<OwlbearRoomState>(LOCAL_ROOM_STATE_EVENT, {
        detail: nextState,
      })
    );
  } catch (error) {
    console.error("Impossible d'écrire l'état local de Loot Tables :", error);
  }
}

export function subscribeToRoomState(
  callback: (state: OwlbearRoomState) => void
): () => void {
  const localStateKey = getLocalRoomStateKey();

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== localStateKey) {
      return;
    }

    void getRoomState().then(callback);
  };

  const handleLocalChange = (event: Event) => {
    const customEvent = event as CustomEvent<OwlbearRoomState>;
    callback(customEvent.detail ?? {});
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener(LOCAL_ROOM_STATE_EVENT, handleLocalChange);

  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(LOCAL_ROOM_STATE_EVENT, handleLocalChange);
  };
}

export async function notifyInfo(message: string): Promise<void> {
  try {
    await OBR.notification.show(localizeLegacyRollNotification(message), "INFO");
  } catch (error) {
    console.error("Impossible d'afficher une notification Owlbear :", error);
  }
}

export async function notifySuccess(message: string): Promise<void> {
  try {
    await OBR.notification.show(localizeLegacyRollNotification(message), "SUCCESS");
  } catch (error) {
    console.error("Impossible d'afficher une notification Owlbear :", error);
  }
}

export async function publishValidatedRoll(summary:ValidatedRollSummary):Promise<{localOpened:boolean}>{
 if(!OBR.isAvailable||!OBR.isReady||await OBR.player.getRole()!=="GM")throw Error("gmOnly");
 const roomId=OBR.room.id,message=createLootBroadcast(summary,roomId,crypto.randomUUID());
 if(OBR.room.id!==roomId||await OBR.player.getRole()!=="GM")throw Error("gmOnly");
 // Transmit only the public projection. No values or currencies leave the GM.
 await OBR.broadcast.sendMessage(VALIDATED_ROLL_CHANNEL,message,{destination:"REMOTE"});
 let localOpened=false;
 try{await openValidatedRollModal(summary,roomId);localOpened=true;}
 catch(error){console.warn("[Loot local gain]",error);}
 return {localOpened};
}

export function subscribeToValidatedRolls(callback:(summary:ValidatedRollSummary)=>void):()=>void{
 const roomId=OBR.room.id,guard=createLootReceiveGuard();
 let active=true,partySeen=false,gmIds=new Set<string>();
 const update=(players:Awaited<ReturnType<typeof OBR.party.getPlayers>>)=>{
  gmIds=new Set(players.filter(p=>p.role==="GM").map(p=>p.connectionId));
 };
 const offParty=OBR.party.onChange(players=>{partySeen=true;update(players);});
 void OBR.party.getPlayers().then(players=>{if(active&&!partySeen)update(players);}).catch(()=>undefined);
 const offMessage=OBR.broadcast.onMessage(VALIDATED_ROLL_CHANNEL,event=>{
  if(!active||OBR.room.id!==roomId||!gmIds.has(event.connectionId))return;
  const now=Date.now(),parsed=parseLootBroadcast(event.data,roomId,now);
  if(!parsed||!guard(event.connectionId,parsed.id,now))return;
  callback(parsed.summary);
 });
 return ()=>{active=false;offParty();offMessage();};
}

export async function openValidatedRollModal(summary:ValidatedRollSummary,roomId=OBR.room.id):Promise<void>{
 if(!OBR.isReady||OBR.room.id!==roomId)throw Error("roomMismatch");
 const role=await OBR.player.getRole();
 if(OBR.room.id!==roomId)throw Error("roomMismatch");
 // Local state for non-GM viewers must also contain the public projection.
 const value=role==="GM"?summary:publicLootSummary(summary);
 const key=getLocalRoomStateKey(),current=await getRoomState();
 if(OBR.room.id!==roomId)throw Error("roomMismatch");
 const next={...current,lastValidatedRoll:value};
 localStorage.setItem(key,JSON.stringify(next));
 window.dispatchEvent(new CustomEvent<OwlbearRoomState>(LOCAL_ROOM_STATE_EVENT,{detail:next}));
 try{await OBR.modal.close(VALIDATED_ROLL_MODAL_ID);}catch{/* already closed */}
 if(OBR.room.id!==roomId)throw Error("roomMismatch");
 const modalUrl=new URL(`${import.meta.env.BASE_URL}?view=loot-gain`,window.location.origin).href;
 await OBR.modal.open({id:VALIDATED_ROLL_MODAL_ID,url:modalUrl,width:GAIN_MODAL_WIDTH,height:GAIN_MODAL_HEIGHT});
}

export async function closeValidatedRollModal(): Promise<void> {
  try {
    await OBR.modal.close(VALIDATED_ROLL_MODAL_ID);
  } catch (error) {
    console.error("Impossible de fermer la modale de gain Owlbear :", error);
  }
}
