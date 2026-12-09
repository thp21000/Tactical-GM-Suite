import {emptyTavernLibrary,normalizeTavernLibrary,tavernStorageKey} from "./tavernModel.ts";
import {emptyLifeRegister,normalizeLifeRegister,lifeStorageKey} from "./tavernLifeModel.ts";
import {emptyBookingRegister,normalizeBookingRegister,bookingStorageKey} from "./tavernBookingModel.ts";
import {normalizeOrders,orderStorageKey} from "./tavernTransport.ts";
import {tavernActiveKey} from "./tavernDialogueModel.ts";
type Store=Pick<Storage,"getItem"|"setItem"|"removeItem">;

// Called only after explicit confirmation and GM scope validation, under the
// same room lock as catalogue, life and booking edits. No async gaps in writes.
export function deleteTavernData(storage:Store,room:string,id:string,shareKeys:readonly string[]=[]){
 const libraryKey=tavernStorageKey(room),lifeKey=lifeStorageKey(room),bookingsKey=bookingStorageKey(room),ordersKey=orderStorageKey(room),activeKey=tavernActiveKey(room);
 const read=<T>(key:string,fallback:T,normalize:(raw:unknown)=>T):T=>{const raw=storage.getItem(key);return raw===null?fallback:normalize(JSON.parse(raw));};
 const library=read(libraryKey,emptyTavernLibrary(),normalizeTavernLibrary),target=library.establishments.find(t=>t.id===id);
 if(!target)throw Error("wizardConflict");
 const life=read(lifeKey,emptyLifeRegister(),normalizeLifeRegister),bookings=read(bookingsKey,emptyBookingRegister(),normalizeBookingRegister),orders=read(ordersKey,[],normalizeOrders);
 const next=normalizeTavernLibrary({...library,establishments:library.establishments.filter(t=>t.id!==id)});
 const nextLife=normalizeLifeRegister({...life,establishments:life.establishments.filter(e=>e.tavernId!==id)});
 const nextBookings=normalizeBookingRegister({...bookings,bookings:bookings.bookings.filter(b=>b.tavernId!==id)});
 // Only delete orders with a definite ID. Old name-only orders may refer to a
 // different or renamed establishment; keep those historical records intact.
 const nextOrders=normalizeOrders(orders.filter(o=>o.tavernId!==id));
 const changes=new Map<string,string|null>([[libraryKey,JSON.stringify(next)]]);
 if(life.establishments.length!==nextLife.establishments.length)changes.set(lifeKey,JSON.stringify(nextLife));
 if(bookings.bookings.length!==nextBookings.bookings.length)changes.set(bookingsKey,JSON.stringify(nextBookings));
 if(orders.length!==nextOrders.length)changes.set(ordersKey,JSON.stringify(nextOrders));
 if(storage.getItem(activeKey)===id)changes.set(activeKey,null);
 for(const key of shareKeys)changes.set(key,null);
 const before=new Map([...changes.keys()].map(key=>[key,storage.getItem(key)]));
 const written:string[]=[];
 const write=(key:string,value:string|null)=>{if(value===null)storage.removeItem(key);else storage.setItem(key,value);};
 try{for(const [key,value] of changes){write(key,value);written.push(key);}}
 catch(error){for(const key of written.reverse())write(key,before.get(key)!);throw error;}
 return next;
}
