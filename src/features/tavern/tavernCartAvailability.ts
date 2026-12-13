import {availableUnits,MAX_BOOKINGS,type BookingRegister,type BookingClock} from "./tavernBookingModel.ts";
import {formulaAvailable,freeRoomGuests,type Tavern} from "./tavernModel.ts";
import {consumeOrderStock} from "./tavernStockModel.ts";
import type {OrderLine,TavernOrder} from "./tavernTransport.ts";
export type CartAvailability={maximum:number;valid:boolean;othersValid:boolean;calendarMissing:boolean};
export type CheckCartAvailability=(itemId:string,lines:OrderLine[])=>Promise<CartAvailability>;
// Authoritative private calculation. Only a bounded purchasable quantity is returned.
export function cartFits(place:Tavern,allowed:ReadonlySet<string>,lines:readonly OrderLine[],reg:BookingRegister,clock:BookingClock|null):boolean{
 if(lines.length>20||new Set(lines.map(l=>l.id)).size!==lines.length)return false;
 const stockLines:TavernOrder["lines"]=[];
 let rooms=0;
 for(const line of lines){
  const item=place.items.find(i=>i.id===line.id);
  if(!item||!allowed.has(line.id)||!Number.isInteger(line.quantity)||line.quantity<1||line.quantity>99||!formulaAvailable(item,place.items))return false;
  if(item.category==="room"){
   const nights=line.nights;
   if(!clock||nights===undefined||!Number.isInteger(nights)||nights<1||nights>365||line.quantity>freeRoomGuests(item,availableUnits(reg.bookings,place.id,item,clock.signature,clock.day,clock.day+nights)))return false;
   rooms++;
  }else{
   if(line.nights!==undefined)return false;
   stockLines.push({id:item.id,name:item.name,price:item.price,quantity:line.quantity,category:item.category});
  }
 }
 if(rooms>0&&reg.bookings.length+rooms>MAX_BOOKINGS)return false;
 try{consumeOrderStock(place,{lines:stockLines} as TavernOrder);return true;}catch{return false;}
}
export function cartAvailability(place:Tavern,allowed:ReadonlySet<string>,lines:readonly OrderLine[],itemId:string,reg:BookingRegister,clock:BookingClock|null):CartAvailability{
 const target=lines.find(l=>l.id===itemId),item=place.items.find(i=>i.id===itemId),others=lines.filter(l=>l.id!==itemId);
 const othersValid=cartFits(place,allowed,others,reg,clock),calendarMissing=item?.category==="room"&&!clock;
 const valid=!!target&&cartFits(place,allowed,lines,reg,clock);
 let low=0,high=target&&item&&allowed.has(itemId)&&othersValid&&!calendarMissing?99:0;
 // Monotonic stock and room-capacity constraints; formula components are shared with the rest of the cart.
 while(low<high){const mid=Math.ceil((low+high)/2);
  if(cartFits(place,allowed,[...others,{...target!,quantity:mid}],reg,clock))low=mid;else high=mid-1;
 }
 return {maximum:low,valid,othersValid,calendarMissing};
}
