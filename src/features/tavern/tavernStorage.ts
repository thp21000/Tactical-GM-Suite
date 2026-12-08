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
