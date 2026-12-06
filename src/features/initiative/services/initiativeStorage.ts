import {subscribeRoomMetadata,subscribeSceneReady} from "../../../core/obr/sdkEvents";
import {planRoomWrite} from "../../../core/storage/roomBudget";
import {readRoomMetadata,writeRoomMetadata} from "../../../core/obr/roomGateway";
import {roomGameSystem} from "../../../core/preferences/roomGameSystem";
import {readPreferences} from "../../../core/storage/preferences";
import OBR,{type Metadata} from "@owlbear-rodeo/sdk";
import {ROOM_METADATA_KEYS,STORAGE_KEYS} from "../../../core/constants/ids";
import {readJson,writeJson} from "../../../core/storage/localStorage";
import type {InitiativeEncounterState} from "../initiativeTypes";
import {createEmptyEncounter} from "./initiativeParticipants";
import {normalizeEncounter} from "./initiativeEncounter";
import {readInitiativeSceneSnapshot,refreshEncounterFromSnapshot,syncInitiativeItems} from "./initiativeSceneState";
import {clearChangedTurnRange} from "../../range/services/rangeTurnModel";

const key=ROOM_METADATA_KEYS.INITIATIVE_STATE;
let emptyRoom:InitiativeEncounterState|undefined;
let emptyLocal:InitiativeEncounterState|undefined;
function fromMetadata(metadata:Metadata):InitiativeEncounterState|null{
  const state=metadata[key];
  return state==null?null:normalizeEncounter(state);
}
export async function readInitiativeState():Promise<InitiativeEncounterState>{
  if(OBR.isAvailable){
    if(!OBR.isReady)throw Error("Owlbear not ready");
    return fromMetadata(await readRoomMetadata())??(emptyRoom??=createEmptyEncounter());
  }
  const state=readJson<unknown>(STORAGE_KEYS.INITIATIVE_FALLBACK_STATE,null);
  return state==null?(emptyLocal??=createEmptyEncounter()):normalizeEncounter(state);
}
export function subscribeToInitiativeState(onChange:(state:InitiativeEncounterState)=>void):()=>void{
  if(!OBR.isReady)return ()=>undefined;
  let previous:string|undefined;
  return subscribeRoomMetadata(metadata=>{
    try{
      const state=fromMetadata(metadata);
      if(!state)return;
      const signature=JSON.stringify(state);
      if(signature===previous)return;
      previous=signature;onChange(state);
    }catch(error){console.warn("[Initiative metadata]",error);}
  });
}
let queue:Promise<unknown>=Promise.resolve();
// All UI and background mutations read the latest persisted state inside the
// same origin lock. No write on hydration, subscription, render or no-op.
export function mutateInitiativeState(change:(state:InitiativeEncounterState)=>InitiativeEncounterState):Promise<InitiativeEncounterState>{
  const roomId=OBR.isAvailable?OBR.room.id:undefined;
  const work=async()=>{
    if(OBR.isAvailable&&(!OBR.isReady||OBR.room.id!==roomId||await OBR.player.getRole()!=="GM"))throw Error("Initiative: GM permission required");
    const metadata=OBR.isAvailable?await readRoomMetadata():undefined;
    const current=metadata?(fromMetadata(metadata)??(emptyRoom??=createEmptyEncounter())):await readInitiativeState();
    const system=metadata?roomGameSystem(metadata):readPreferences().gameSystem;
    let sceneChanged=false;
    const offScene=OBR.isAvailable?subscribeSceneReady(()=>{sceneChanged=true;}):()=>undefined;
    const valid=()=>!sceneChanged&&(!OBR.isAvailable||OBR.room.id===roomId);
    try{
    // Reuse a single fresh scene snapshot within this mutation only.
    const snapshot=await readInitiativeSceneSnapshot();
    const refreshed=refreshEncounterFromSnapshot(current,system,snapshot);
    const next=clearChangedTurnRange(current,refreshEncounterFromSnapshot(change(refreshed),system,snapshot));
    // Reject a known oversized encounter before altering token visibility.
    if(metadata)planRoomWrite(metadata,{[key]:next});
    if(!valid())throw Error("Initiative: scene changed");
    if(snapshot)await syncInitiativeItems(current,next,snapshot,valid);
    if(next===current||JSON.stringify(next)===JSON.stringify(current))return current;
    if(OBR.isAvailable){
      if(OBR.room.id!==roomId||await OBR.player.getRole()!=="GM")throw Error("Initiative: GM permission required");
      if(!valid())throw Error("Initiative: scene changed");
      // JSON round-trip omits undefined optional properties before SDK validation.
      await writeRoomMetadata({[key]:JSON.parse(JSON.stringify(next))});
    }else if(!writeJson(STORAGE_KEYS.INITIATIVE_FALLBACK_STATE,next))throw Error("Initiative storage unavailable");
    return next;
    }finally{offScene();}
  };
  const run=async()=>{
    if(typeof navigator==="undefined"||!navigator.locks)return work();
    let started=false;
    try{return await navigator.locks.request("tactical-gm-suite:initiative",()=>{started=true;return work();});}
    catch(error){if(started)throw error;return work();}
  };
  const next=queue.catch(()=>undefined).then(run);
  queue=next;
  return next;
}
export function resetInitiativeState(){return mutateInitiativeState(()=>createEmptyEncounter());}
