import {createBooking,normalizeBookingRegister,type BookingRegister,type BookingClock} from "./tavernBookingModel.ts";
import {orderKey,orderLineTotal,type TavernOrder,type OrderStatus} from "./tavernTransport.ts";
import type {Tavern} from "./tavernModel.ts";
// Pure transaction planning: nothing is persisted until every requested stay is valid.
export function planCheckoutBookings(reg:BookingRegister,place:Tavern,order:TavernOrder,clock:BookingClock|null,label:(day:number)=>string,makeId:()=>string=()=>crypto.randomUUID()){
 if(!order.checkout||order.tavernId!==place.id||order.currency!==place.currency)throw Error("bookingConflict");
 let next=reg;
 const lines=order.lines.map(line=>{
  if(line.category!=="room"||line.bookingId)return line;
  if(!clock||!line.nights||!line.roomGuests)throw Error("bookingConflict");
  const item=place.items.find(i=>i.id===line.id&&i.category==="room");
  if(!item||item.name!==line.name||item.price!==line.price)throw Error("bookingConflict");
  const booking=createBooking(next,place,item,{guest:order.playerName||"GM",start:clock.day,nights:line.nights,units:line.roomGuests},clock,makeId(),label(clock.day),label(clock.day+line.nights));
  if(booking.total!==orderLineTotal(line)||booking.units!==line.quantity)throw Error("bookingConflict");
  next=normalizeBookingRegister({...next,bookings:[...next.bookings,{...booking,orderRef:orderKey(order),integrated:true}]});
  return {...line,bookingId:booking.id,arrivalLabel:booking.arrivalLabel,departureLabel:booking.departureLabel};
 });
 return {register:next,order:{...order,lines}};
}
export function settleCheckoutBookings(reg:BookingRegister,order:TavernOrder,status:OrderStatus):BookingRegister{
 if(!order.checkout||!["paid","cancelled","refunded"].includes(status))return reg;
 const roomLines=order.lines.filter(l=>l.category==="room");
 if(!roomLines.length)return reg;
 const ids=new Set(roomLines.map(l=>l.bookingId));
 if(ids.has(undefined)||roomLines.some(l=>!reg.bookings.some(b=>b.id===l.bookingId&&b.integrated&&b.orderRef===orderKey(order)&&b.total===orderLineTotal(l)&&!b.cancelled&&(status==="refunded"?b.payment==="paid":b.payment===undefined))))throw Error("bookingConflict");
 return normalizeBookingRegister({...reg,bookings:reg.bookings.map(b=>!ids.has(b.id)?b:status==="paid"?{...b,payment:"paid"}:status==="refunded"?{...b,payment:"refunded",cancelled:true}:{...b,cancelled:true})});
}
