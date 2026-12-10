import {readRegister,writeRegister,withTavernLock} from "./tavernLocalRepository";
import OBR from "@owlbear-rodeo/sdk";
import {emptyTavernLibrary,normalizeTavernLibrary,tavernStorageKey} from "./tavernModel";
import {emptyLifeRegister,emptyLife,normalizeLifeRegister,lifeStorageKey,type LifeRegister,type TavernLifeEntry} from "./tavernLifeModel";
export const LIFE_EVENT="tgm-tavern-life";
export function readLifeRegister(roomId:string):LifeRegister{
 return readRegister(localStorage,lifeStorageKey(roomId),emptyLifeRegister,normalizeLifeRegister);
}
export async function modifyLife(roomId:string,tavernId:string,available:boolean,valid:()=>boolean,change:(entry:TavernLifeEntry)=>TavernLifeEntry){
 const work=async()=>{
  if(!valid()||available&&(!OBR.isReady||OBR.room.id!==roomId||await OBR.player.getRole()!=="GM"||OBR.room.id!==roomId)||!valid())throw Error("scope");
  const raw=localStorage.getItem(tavernStorageKey(roomId));if(!raw)throw Error("scope");
  const lib=readRegister(localStorage,tavernStorageKey(roomId),emptyTavernLibrary,normalizeTavernLibrary),ids=new Set(lib.establishments.map(t=>t.id));
  if(!ids.has(tavernId))throw Error("scope");
  const reg=readLifeRegister(roomId),entry=reg.establishments.find(e=>e.tavernId===tavernId)??emptyLife(tavernId);
  const updated=change(entry);if(updated.tavernId!==tavernId)throw Error("scope");
  const next=normalizeLifeRegister({version:1,establishments:[...reg.establishments.filter(e=>e.tavernId!==tavernId&&(ids.has(e.tavernId)||e.people.length||e.rumors.length||e.events?.length||e.contests?.length)),updated]});
  writeRegister(localStorage,lifeStorageKey(roomId),next);window.dispatchEvent(new Event(LIFE_EVENT));return next;
 };
 return withTavernLock(roomId,work);
}
