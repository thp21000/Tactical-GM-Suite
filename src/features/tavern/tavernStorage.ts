import {grantKey,clearGrants} from "./tavernOrderAuthorization";
import {tavernActiveKey} from "./tavernDialogueModel";
import {stopTavernAmbience} from "./tavernMediaLive";
import {deleteTavernData} from "./tavernDeletion";
import {readMenu,liveKey,LIVE_EVENT,sendTavern,assertRole} from "./tavernLiveStorage";
import {readGameHost,gameLiveKey,GAME_EVENT,notifyClosedContest} from "./tavernGameLive";
import OBR from "@owlbear-rodeo/sdk";
import {emptyLife,normalizeLifeRegister,lifeStorageKey,type TavernLifeEntry} from "./tavernLifeModel";
import type {Tavern} from "./tavernModel";
import {readLifeRegister} from "./tavernLifeStorage";
import {assertCatalogBookings,readBookings,readCampaignClock} from "./tavernBookingStorage";
import {emptyTavernLibrary,normalizeTavernLibrary,tavernStorageKey,type TavernLibrary} from "./tavernModel";
export function readTaverns(roomId:string):TavernLibrary{
 const raw=localStorage.getItem(tavernStorageKey(roomId));
 return raw===null?emptyTavernLibrary():normalizeTavernLibrary(JSON.parse(raw));
}
export async function modifyTaverns(roomId:string,valid:()=>Promise<boolean>,change:(value:TavernLibrary)=>TavernLibrary):Promise<TavernLibrary>{
 const work=async()=>{
  if(!await valid())throw Error("scope");
  const next=normalizeTavernLibrary(change(readTaverns(roomId)));
  const life=readLifeRegister(roomId);
  if(life.establishments.some(e=>(e.people.length||e.rumors.length)&&!next.establishments.some(t=>t.id===e.tavernId)))throw Error("lifeCatalogConflict");
  if(life.establishments.some(e=>e.events?.length&&!next.establishments.some(t=>t.id===e.tavernId)))throw Error("eventCatalogConflict");
  if(life.establishments.some(e=>e.contests?.length&&!next.establishments.some(t=>t.id===e.tavernId)))throw Error("gameCatalogConflict");
  const bookings=readBookings(roomId);
  if(bookings.bookings.length)assertCatalogBookings(next,bookings,readCampaignClock(roomId));
  localStorage.setItem(tavernStorageKey(roomId),JSON.stringify(next));return next;
 };
 return typeof navigator!=="undefined"&&navigator.locks?navigator.locks.request("tgm:tavern:"+roomId,work):work();
}

// A single user-visible save under the same lock as reservation and life writes.
// Compare editable fields only; preserve live crowd, event and contest updates.
export async function saveTavernDraft(roomId:string,valid:()=>Promise<boolean>,draft:Tavern,people:TavernLifeEntry["people"],rumors:TavernLifeEntry["rumors"],base?:{tavern:Tavern;people:TavernLifeEntry["people"];rumors:TavernLifeEntry["rumors"]}):Promise<TavernLibrary>{
 const work=async()=>{
  if(!await valid())throw Error("scope");
  const library=readTaverns(roomId),life=readLifeRegister(roomId),current=library.establishments.find(t=>t.id===draft.id),entry=life.establishments.find(e=>e.tavernId===draft.id)??emptyLife(draft.id);
  if(base?JSON.stringify(current)!==JSON.stringify(base.tavern)||JSON.stringify([entry.people,entry.rumors])!==JSON.stringify([base.people,base.rumors]):!!current)throw Error("wizardConflict");
  const next=normalizeTavernLibrary({...library,establishments:current?library.establishments.map(t=>t.id===draft.id?draft:t):[...library.establishments,draft]});
  const bookings=readBookings(roomId);if(bookings.bookings.length)assertCatalogBookings(next,bookings,readCampaignClock(roomId));
  const nextLife=normalizeLifeRegister({...life,establishments:[...life.establishments.filter(e=>e.tavernId!==draft.id),{...entry,people,rumors}]});
  const key=tavernStorageKey(roomId),old=localStorage.getItem(key);
  localStorage.setItem(key,JSON.stringify(next));
  try{localStorage.setItem(lifeStorageKey(roomId),JSON.stringify(nextLife));}catch(error){if(old===null)localStorage.removeItem(key);else localStorage.setItem(key,old);throw error;}
  return next;
 };
 return typeof navigator!=="undefined"&&navigator.locks?navigator.locks.request("tgm:tavern:"+roomId,work):work();
}

 // Explicit destructive action; ordinary catalogue edits retain their guards.
export async function deleteTavern(roomId:string,valid:()=>Promise<boolean>,id:string,available:boolean){
 const work=async()=>{
  if(!await valid())throw Error("scope");
  const menu=readMenu(roomId,"host"),game=readGameHost(roomId);
  const closedMenu=menu?.tavern.id===id?menu:undefined,closedGame=game?.tavernId===id?game:undefined;
  const wasActive=localStorage.getItem(tavernActiveKey(roomId))===id;
  const keys=[...(closedMenu?[liveKey(roomId)+"host"]:[]),...(closedGame?[gameLiveKey(roomId)+"host"]:[]),...(wasActive?[grantKey(roomId)]:[])];
  const library=deleteTavernData(localStorage,roomId,id,keys);
  window.dispatchEvent(new Event(LIVE_EVENT));window.dispatchEvent(new Event(GAME_EVENT));
  return {library,closedMenu,closedGame,wasActive};
 };
 const {library,closedMenu,closedGame,wasActive}=await (typeof navigator!=="undefined"&&navigator.locks?navigator.locks.request("tgm:tavern:"+roomId,work):work());
 let shareFailed=false;
 if(available&&(closedMenu||closedGame||wasActive)){
  try{
   await assertRole(roomId,"GM");const connection=await OBR.player.getConnectionId();await assertRole(roomId,"GM");
   const tasks:Promise<void>[]=[];
   if(closedMenu?.host===connection)tasks.push(sendTavern({v:1,type:"close",room:roomId,host:connection,session:closedMenu.session,expiresAt:closedMenu.expiresAt}));
   if(closedGame?.host===connection)tasks.push(notifyClosedContest(closedGame));
   if(wasActive)tasks.push(stopTavernAmbience(roomId));
   shareFailed=(await Promise.allSettled(tasks)).some(result=>result.status==="rejected");
  }catch{shareFailed=true;}
 }
 return {library,shareFailed};
}

// Switch active place under the same local lock as catalogue updates. Revoke
// locally before attempting network notifications; delivery failure cannot reopen a session.
export async function changeActiveTavern(roomId:string,id:string,valid:()=>Promise<boolean>,available:boolean):Promise<boolean>{
 const work=async()=>{
  if(!await valid())throw Error("scope");
  if(id&&!readTaverns(roomId).establishments.some(t=>t.id===id))throw Error("scope");
  const key=tavernActiveKey(roomId),previous=localStorage.getItem(key)??"";
  if(previous===id)return null;
  const menu=readMenu(roomId,"host"),game=readGameHost(roomId);
  clearGrants(localStorage,roomId);
  if(id)localStorage.setItem(key,id);else localStorage.removeItem(key);
  if(menu&&menu.tavern.id!==id)localStorage.removeItem(liveKey(roomId)+"host");
  if(game&&game.tavernId!==id)localStorage.removeItem(gameLiveKey(roomId)+"host");
  window.dispatchEvent(new Event(LIVE_EVENT));window.dispatchEvent(new Event(GAME_EVENT));
  return {previous,menu:menu&&menu.tavern.id!==id?menu:undefined,game:game&&game.tavernId!==id?game:undefined};
 };
 const changed=await (typeof navigator!=="undefined"&&navigator.locks?navigator.locks.request("tgm:tavern:"+roomId,work):work());
 if(!changed||!available)return false;
 try{
  await assertRole(roomId,"GM");const connection=await OBR.player.getConnectionId();await assertRole(roomId,"GM");
  const tasks:Promise<void>[]=[];
  if(changed.menu?.host===connection)tasks.push(sendTavern({v:1,type:"close",room:roomId,host:connection,session:changed.menu.session,expiresAt:changed.menu.expiresAt}));
  if(changed.game?.host===connection)tasks.push(notifyClosedContest(changed.game));
  if(changed.previous)tasks.push(stopTavernAmbience(roomId));
  return (await Promise.allSettled(tasks)).some(result=>result.status==="rejected");
 }catch{return true;}
}
