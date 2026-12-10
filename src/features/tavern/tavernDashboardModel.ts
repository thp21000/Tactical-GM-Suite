import {roomInventory,MAX_ITEMS,type Tavern,type TavernItem,type TavernLibrary} from "./tavernModel.ts";
import {availableUnits,bookingStatus,type BookingRegister,type BookingClock} from "./tavernBookingModel.ts";
import type {TavernLifeEntry} from "./tavernLifeModel.ts";
import {terminalOrder,type TavernOrder} from "./tavernTransport.ts";
const fold=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export function matchesTavernSearch(query:string,fields:readonly (string|undefined)[]){
 const haystack=fold(fields.filter(Boolean).join(" "));return fold(query).split(/\s+/).every(word=>haystack.includes(word));
}
export function dashboardStats(tavern:Tavern,entry:TavernLifeEntry,orders:readonly TavernOrder[]|null,register:BookingRegister|null,clock:BookingClock|null){
 const related=orders?.filter(o=>o.tavernId?o.tavernId===tavern.id:o.tavernName===tavern.name);
 const rooms=tavern.items.filter(i=>i.category==="room"&&i.available);
 const bookings=register?.bookings.filter(b=>b.tavernId===tavern.id);
 // Different inventory types (whole rooms vs shared beds) cannot be added meaningfully.
 const lodging=rooms.map(item=>({id:item.id,name:item.name,billing:item.roomBilling,total:roomInventory(item),free:clock&&bookings&&!bookings.some(b=>!b.cancelled&&b.itemId===item.id&&b.signature!==clock.signature)?availableUnits(bookings,tavern.id,item,clock.signature,clock.day,clock.day+1):null}));
 return {people:entry.people.length,present:entry.people.filter(p=>p.present).length,staff:entry.people.filter(p=>p.role==="staff"&&p.present).length,rumors:entry.rumors.length,quests:entry.people.reduce((n,p)=>n+(p.quests??[]).filter(q=>q.status==="open"||q.status==="active").length,0),waiting:related?.filter(o=>o.status==="received").length??null,open:related?.filter(o=>!terminalOrder(o.status)).length??null,occupied:clock&&bookings?bookings.some(b=>!b.cancelled&&b.signature!==clock.signature)?null:bookings.filter(b=>bookingStatus(b,clock)==="occupied").length:null,articles:tavern.items.length,lodging};
}

// Compare the original item, not the entire catalogue, preserving unrelated concurrent edits.
export function updateCatalogueItem(lib:TavernLibrary,tavernId:string,id:string,item:TavernItem|undefined,expected:TavernItem|undefined):TavernLibrary{
 const place=lib.establishments.find(t=>t.id===tavernId);
 if(!place||item&&item.id!==id||JSON.stringify(place.items.find(i=>i.id===id))!==JSON.stringify(expected)||!item&&!expected||item&&!expected&&place.items.length>=MAX_ITEMS)throw Error("wizardConflict");
 const items=item?(expected?place.items.map(i=>i.id===id?item:i):[...place.items,item]):place.items.filter(i=>i.id!==id);
 return {...lib,establishments:lib.establishments.map(t=>t.id===tavernId?{...t,items}:t)};
}
