import {roomInventory,roomUnits,roomQuote,type Tavern,type TavernItem,type TavernLibrary} from "./tavernModel.ts";
export const MAX_BOOKINGS=500,MAX_STAY_NIGHTS=365,MAX_ARRIVAL_OFFSET=365;
export type BookingClock={signature:string;day:number};
export type Booking={id:string;tavernId:string;itemId:string;itemName:string;guest:string;signature:string;start:number;end:number;units:number;price:number;currency:string;total:number;arrivalLabel:string;departureLabel:string;cancelled:boolean;guests?:number;billing?:"room"|"guest";capacity?:number;orderRef?:string;integrated?:true;payment?:"paid"|"refunded";mealsIncluded?:number};
export type BookingRegister={version:1;bookings:Booking[]};
export type BookingInput={guest:string;start:number;nights:number;units:number};
export const bookingStorageKey=(roomId:string)=>"fr.quentin.tactical-gm-suite/tavern-bookings/"+roomId;
export const emptyBookingRegister=():BookingRegister=>({version:1,bookings:[]});
const record=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=="object"||Array.isArray(v))throw Error("invalid");return v as Record<string,unknown>;};
const text=(v:unknown,n:number)=>{if(typeof v!=="string"||!v.trim()||v.length>n)throw Error("invalid");return v.trim();};
const int=(v:unknown,min:number,max:number)=>{if(typeof v!=="number"||!Number.isSafeInteger(v)||v<min||v>max)throw Error("invalid");return v;};
const validId=(v:unknown)=>{const s=text(v,80);if(!/^[a-zA-Z0-9_-]+$/.test(s)||["__proto__","constructor","prototype"].includes(s))throw Error("invalid");return s;};
export function normalizeBookingRegister(raw:unknown):BookingRegister{
 const data=record(raw);if(data.version!==1||!Array.isArray(data.bookings)||data.bookings.length>MAX_BOOKINGS)throw Error("invalid");
 const seen=new Set<string>();
 const bookings:Booking[]=data.bookings.map(value=>{
  const r=record(value),id=validId(r.id),start=int(r.start,-1000000000,1000000000),end=int(r.end,start+1,start+MAX_STAY_NIGHTS),units=int(r.units,1,99),price=int(r.price,0,100000000),total=units*price*(end-start);
  const billing=r.billing===undefined?undefined:r.billing==="room"||r.billing==="guest"?r.billing:(()=>{throw Error("invalid");})();
  const guests=billing===undefined?undefined:int(r.guests,1,99),capacity=billing===undefined?undefined:int(r.capacity,1,99);
  if(billing===undefined&&(r.guests!==undefined||r.capacity!==undefined)||billing!==undefined&&units!==(billing==="room"?Math.ceil(guests!/capacity!):guests))throw Error("invalid");
  if(r.integrated!==undefined&&(r.integrated!==true||r.orderRef===undefined)||seen.has(id)||r.total!==total||typeof r.cancelled!=="boolean"||r.payment!==undefined&&r.payment!=="paid"&&r.payment!=="refunded")throw Error("invalid");seen.add(id);
  return {id,tavernId:validId(r.tavernId),itemId:validId(r.itemId),itemName:text(r.itemName,100),guest:text(r.guest,100),signature:text(r.signature,8192),start,end,units,price,currency:text(r.currency,12),total,arrivalLabel:text(r.arrivalLabel,256),departureLabel:text(r.departureLabel,256),cancelled:r.cancelled,...(r.integrated===true?{integrated:true as const}:{}),...(r.payment===undefined?{}:{payment:r.payment as "paid"|"refunded"}),...(billing?{billing,guests,capacity}:{}),...(r.orderRef===undefined?{}:{orderRef:text(r.orderRef,1024)}),...(r.mealsIncluded===undefined?{}:{mealsIncluded:int(r.mealsIncluded,0,10)})};
 });
 return {version:1,bookings};
}
export function bookingStatus(booking:Booking,clock?:BookingClock|null):"cancelled"|"unknown"|"upcoming"|"occupied"|"ended"{
 if(booking.cancelled)return "cancelled";
 if(!clock||booking.signature!==clock.signature)return "unknown";
 return clock.day<booking.start?"upcoming":clock.day<booking.end?"occupied":"ended";
}
// Cancelling a stay releases inventory but preserves payment history and the original order.
export function cancelBookingStay(reg:BookingRegister,id:string,clock:BookingClock|null):BookingRegister{
 const booking=reg.bookings.find(b=>b.id===id);if(!booking)throw Error("bookingConflict");
 const status=bookingStatus(booking,clock);if(status==="ended"||status==="cancelled")throw Error("bookingConflict");
 return normalizeBookingRegister({...reg,bookings:reg.bookings.map(b=>b.id===id?{...b,cancelled:true}:b)});
}
// Sweep only interval boundaries; overlapping stays consume capacity on the
// same night, checkout never consumes the departure date.
function peak(rows:readonly Booking[],start:number,end:number):number{
 const events=new Map<number,number>();
 const add=(day:number,n:number)=>events.set(day,(events.get(day)??0)+n);
 for(const r of rows){const a=Math.max(start,r.start),b=Math.min(end,r.end);if(a<b){add(a,r.units);add(b,-r.units);}}
 let used=0,max=0;for(const [,delta] of [...events].sort((a,b)=>a[0]-b[0])){used+=delta;max=Math.max(max,used);}return max;
}
export function availableUnits(rows:readonly Booking[],tavernId:string,item:TavernItem,signature:string,start:number,end:number):number{
 if(item.category!=="room"||!item.available||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||end<=start)return 0;
 const matching=rows.filter(r=>!r.cancelled&&r.tavernId===tavernId&&r.itemId===item.id);
 // A different calendar must be resolved rather than silently freeing inventory.
 if(matching.some(r=>r.signature!==signature))return 0;
 if(matching.some(r=>r.start<end&&r.end>start&&(r.billing!==item.roomBilling||r.billing==="room"&&r.capacity!==item.roomCapacity)))return 0;
 return Math.max(0,roomInventory(item)-peak(matching,start,end));
}
export function createBooking(reg:BookingRegister,tavern:Tavern,item:TavernItem,input:BookingInput,clock:BookingClock,id:string,arrivalLabel:string,departureLabel:string):Booking{
 if(reg.bookings.length>=MAX_BOOKINGS)throw Error("bookingLimit");
 const start=int(input.start,clock.day,clock.day+MAX_ARRIVAL_OFFSET),nights=int(input.nights,1,MAX_STAY_NIGHTS),guests=int(input.units,1,99),units=roomUnits(item,guests),end=start+nights;
 if(units>availableUnits(reg.bookings,tavern.id,item,clock.signature,start,end))throw Error("bookingConflict");
 const booking:Booking={id,tavernId:tavern.id,itemId:item.id,itemName:item.name,guest:input.guest.trim(),signature:clock.signature,start,end,units,price:item.price,currency:tavern.currency,total:roomQuote(item,guests,nights),arrivalLabel,departureLabel,cancelled:false,...(item.roomBilling?{billing:item.roomBilling,guests,capacity:item.roomCapacity??1}:{}),...(item.mealsIncluded?{mealsIncluded:item.mealsIncluded}:{})};
 const normalized=normalizeBookingRegister({version:1,bookings:[...reg.bookings,booking]});
 return normalized.bookings[normalized.bookings.length-1];
}
export function assertCatalogBookings(library:TavernLibrary,reg:BookingRegister,clock?:BookingClock|null){
 // Keep historical entries accessible until explicitly removed in the register.
 if(reg.bookings.some(b=>!library.establishments.some(t=>t.id===b.tavernId)))throw Error("bookingCatalogConflict");
 const live=reg.bookings.filter(r=>!r.cancelled&&bookingStatus(r,clock)!=="ended"),groups=new Map<string,Booking[]>();
 for(const r of live){const key=JSON.stringify([r.tavernId,r.itemId,r.signature]);const group=groups.get(key)??[];group.push(r);groups.set(key,group);}
 for(const rows of groups.values()){
  const first=rows[0],item=library.establishments.find(t=>t.id===first.tavernId)?.items.find(i=>i.id===first.itemId&&i.category==="room");
  if(!item||rows.some(r=>r.billing!==item.roomBilling||r.billing==="room"&&r.capacity!==item.roomCapacity)||peak(rows,clock?.signature===first.signature?clock.day:-Infinity,Infinity)>roomInventory(item))throw Error("bookingCatalogConflict");
 }
}

export function bookingMeals(booking:Pick<Booking,"mealsIncluded"|"units"|"guests"|"start"|"end">){return (booking.mealsIncluded??0)*(booking.guests??booking.units)*(booking.end-booking.start);}
