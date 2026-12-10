import {readRegister,writeRegister,withTavernLock,commitLocalChanges} from "./tavernLocalRepository";
import {sanitizeCalendarProject} from "../calendar/vendor/importExport/calendarImportExport";
import {absoluteDayToCalendarDate} from "../calendar/vendor/calendar/dateEngine";
import type {CalendarProject} from "../calendar/vendor/domain/types";
import {emptyTavernLibrary,normalizeTavernLibrary,tavernStorageKey,type TavernLibrary} from "./tavernModel";
import {bookingStorageKey,emptyBookingRegister,normalizeBookingRegister,createBooking,bookingStatus,assertCatalogBookings,type BookingInput,type BookingClock,type BookingRegister} from "./tavernBookingModel";
import {normalizeOrders,orderStorageKey,orderKey} from "./tavernTransport";
import {readOrders,LIVE_EVENT} from "./tavernLiveStorage";
export {assertCatalogBookings};
export type CampaignClock=BookingClock&{project:CalendarProject};
export const BOOKING_EVENT="tgm-tavern-bookings";
export const calendarStorageKey=(roomId:string)=>"tgm-calendar.project."+roomId;
function normalizeCampaignClock(raw:unknown):CampaignClock|null{
  const parsed=sanitizeCalendarProject(raw);if(!parsed.ok)return null;
  const project=parsed.project,system=project.calendarSystem,day=project.currentTime.absoluteDay;
  if(!Number.isSafeInteger(day)||Math.abs(day)>999999000)return null;
  const signature=JSON.stringify([project.id,system.startYear,[...system.months].sort((a,b)=>a.order-b.order).map(m=>[m.id,m.days])]);
  if(signature.length>8192)return null;
  return {signature,day,project};
}
export function readCampaignClock(roomId:string):CampaignClock|null{
 try{return readRegister(localStorage,calendarStorageKey(roomId),()=>null,normalizeCampaignClock);}catch{return null;}
}
export function campaignDayLabel(clock:CampaignClock,day:number){
 const d=absoluteDayToCalendarDate({absoluteDay:day,hour:0,minute:0},clock.project.calendarSystem);
 return (d.dayOfMonth+" "+d.monthName+" "+d.year+" "+clock.project.calendarSystem.eraName).trim().slice(0,256);
}
export function readBookings(roomId:string):BookingRegister{
 return readRegister(localStorage,bookingStorageKey(roomId),emptyBookingRegister,normalizeBookingRegister);
}
async function modify(roomId:string,valid:()=>Promise<boolean>,change:(value:BookingRegister)=>BookingRegister):Promise<BookingRegister>{
 const work=async()=>{if(!await valid())throw Error("scope");const next=normalizeBookingRegister(change(readBookings(roomId)));writeRegister(localStorage,bookingStorageKey(roomId),next);window.dispatchEvent(new Event(BOOKING_EVENT));return next;};
 return withTavernLock(roomId,work);
}
export async function reserveRoom(roomId:string,tavernId:string,itemId:string,input:BookingInput,expected:BookingClock,valid:()=>Promise<boolean>,source?:{key:string;lineId:string}){
 return withTavernLock(roomId,async()=>{
  if(!await valid())throw Error("scope");const reg=readBookings(roomId);
  const clock=readCampaignClock(roomId);if(!clock||clock.signature!==expected.signature||clock.day!==expected.day)throw Error("bookingConflict");
  const raw=localStorage.getItem(tavernStorageKey(roomId));if(!raw)throw Error("bookingConflict");
  const lib:TavernLibrary=readRegister(localStorage,tavernStorageKey(roomId),emptyTavernLibrary,normalizeTavernLibrary),tavern=lib.establishments.find(t=>t.id===tavernId),item=tavern?.items.find(i=>i.id===itemId);
  if(!tavern||!item)throw Error("bookingConflict");
  const booking=createBooking(reg,tavern,item,input,clock,crypto.randomUUID(),campaignDayLabel(clock,input.start),campaignDayLabel(clock,input.start+input.nights));
  if(!source){const next=normalizeBookingRegister({...reg,bookings:[...reg.bookings,booking]});writeRegister(localStorage,bookingStorageKey(roomId),next);window.dispatchEvent(new Event(BOOKING_EVENT));return next;}
  const orders=readOrders(roomId),order=orders.find(o=>orderKey(o)===source.key),line=order?.lines.find(l=>l.id===source.lineId);
  if(!order||order.tavernId!==tavernId||!["accepted","preparing","served"].includes(order.status)||!line||line.category!=="room"||line.bookingId||line.id!==itemId||input.units!==(line.roomGuests??line.quantity))throw Error("bookingConflict");
  const next=normalizeBookingRegister({...reg,bookings:[...reg.bookings,{...booking,orderRef:source.key}]});
  const updated=normalizeOrders(orders.map(o=>orderKey(o)===source.key?{...o,lines:o.lines.map(l=>l.id===source.lineId?{...l,bookingId:booking.id}:l)}:o));
  commitLocalChanges(localStorage,new Map([[bookingStorageKey(roomId),JSON.stringify(next)],[orderStorageKey(roomId),JSON.stringify(updated)]]));window.dispatchEvent(new Event(LIVE_EVENT));window.dispatchEvent(new Event(BOOKING_EVENT));return next;
 });
}
export async function changeBooking(roomId:string,id:string,action:"cancel"|"remove"|"pay"|"refund",valid:()=>Promise<boolean>){
 return modify(roomId,valid,reg=>{
  const booking=reg.bookings.find(b=>b.id===id);if(!booking)throw Error("bookingConflict");
  const status=bookingStatus(booking,readCampaignClock(roomId));
  if(action==="pay"||action==="refund"){
   if(action==="pay"&&(booking.cancelled||booking.payment==="paid"||booking.payment==="refunded")||action==="refund"&&booking.payment!=="paid")throw Error("bookingConflict");
   return {...reg,bookings:reg.bookings.map(b=>b.id===id?{...b,payment:action==="pay"?"paid":"refunded"}:b)};
  }
  if(action==="remove"){if(booking.payment==="paid"||status!=="ended"&&status!=="cancelled")throw Error("bookingConflict");return {...reg,bookings:reg.bookings.filter(b=>b.id!==id)};}
  if(status==="ended"||status==="cancelled")throw Error("bookingConflict");
  return {...reg,bookings:reg.bookings.map(b=>b.id===id?{...b,cancelled:true}:b)};
 });
}
