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
