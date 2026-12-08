import OBR from "@owlbear-rodeo/sdk";
import {normalizeTavernLibrary,tavernStorageKey} from "./tavernModel";
import {emptyLifeRegister,emptyLife,normalizeLifeRegister,lifeStorageKey,type LifeRegister,type TavernLifeEntry} from "./tavernLifeModel";
export function readLifeRegister(roomId:string):LifeRegister{
 const raw=localStorage.getItem(lifeStorageKey(roomId));return raw===null?emptyLifeRegister():normalizeLifeRegister(JSON.parse(raw));
}
export async function modifyLife(roomId:string,tavernId:string,available:boolean,valid:()=>boolean,change:(entry:TavernLifeEntry)=>TavernLifeEntry){
 const work=async()=>{
  if(!valid()||available&&(!OBR.isReady||OBR.room.id!==roomId||await OBR.player.getRole()!=="GM"||OBR.room.id!==roomId)||!valid())throw Error("scope");
  const raw=localStorage.getItem(tavernStorageKey(roomId));if(!raw)throw Error("scope");
  const lib=normalizeTavernLibrary(JSON.parse(raw)),ids=new Set(lib.establishments.map(t=>t.id));
  if(!ids.has(tavernId))throw Error("scope");
  const reg=readLifeRegister(roomId),entry=reg.establishments.find(e=>e.tavernId===tavernId)??emptyLife(tavernId);
  const updated=change(entry);if(updated.tavernId!==tavernId)throw Error("scope");
  const next=normalizeLifeRegister({version:1,establishments:[...reg.establishments.filter(e=>e.tavernId!==tavernId&&(ids.has(e.tavernId)||e.people.length||e.rumors.length||e.events?.length||e.contests?.length)),updated]});
  localStorage.setItem(lifeStorageKey(roomId),JSON.stringify(next));return next;
 };
 return typeof navigator!=="undefined"&&navigator.locks?navigator.locks.request("tgm:tavern:"+roomId,work):work();
}
