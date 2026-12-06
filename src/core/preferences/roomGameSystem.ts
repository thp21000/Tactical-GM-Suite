import {subscribeRoomMetadata} from "../../core/obr/sdkEvents";
import {readRoomMetadata,updateRoomMetadata} from "../obr/roomGateway";
import {translate} from "../../i18n/translate";
import OBR from "@owlbear-rodeo/sdk";
import {ROOM_METADATA_KEYS} from "../constants/ids";
import {isGameSystemPreference,type GameSystemPreference} from "../config/appOptions";
import {readPreferences} from "../storage/preferences";
export function roomGameSystem(metadata:Record<string,unknown>):GameSystemPreference{
 const value=metadata[ROOM_METADATA_KEYS.CORE_STATE] as {gameSystem?:unknown}|undefined;
 return isGameSystemPreference(value?.gameSystem)?value.gameSystem:"PF2E";
}
export async function readGameSystem():Promise<GameSystemPreference>{
 return OBR.isAvailable&&OBR.isReady?roomGameSystem(await readRoomMetadata()):readPreferences().gameSystem;
}
export function subscribeGameSystem(fn:(system:GameSystemPreference)=>void){
 let previous:GameSystemPreference|undefined;
 return subscribeRoomMetadata(metadata=>{const next=roomGameSystem(metadata);if(next!==previous){previous=next;fn(next);}});
}
let queue:Promise<unknown>=Promise.resolve();
export async function setRoomGameSystem(gameSystem:GameSystemPreference){
 const work=async()=>{
  if(await OBR.player.getRole()!=="GM")throw Error(translate(readPreferences().language,"settings.system.gmOnlyError"));
  await updateRoomMetadata(metadata=>{
   const encounter=metadata[ROOM_METADATA_KEYS.INITIATIVE_STATE] as {combatActive?:boolean;participants?:unknown[]}|undefined;
   if(roomGameSystem(metadata)!==gameSystem&&(encounter?.combatActive??!!encounter?.participants?.length))throw Error(translate(readPreferences().language,"settings.system.activeCombat"));
   const old=metadata[ROOM_METADATA_KEYS.CORE_STATE];
   if(old&&typeof old==="object"&&(old as {gameSystem?:unknown}).gameSystem===gameSystem)return {};
   return {[ROOM_METADATA_KEYS.CORE_STATE]:{...(old&&typeof old==="object"&&!Array.isArray(old)?old:{}),gameSystem}};
  });
 };
 const next=queue.catch(()=>undefined).then(work);queue=next;await next;
}
