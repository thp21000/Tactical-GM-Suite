import {readRegister,writeRegister,withTavernLock} from "./tavernLocalRepository";
import {sanitizeCalendarProject} from "../calendar/vendor/importExport/calendarImportExport";
import {absoluteDayToCalendarDate} from "../calendar/vendor/calendar/dateEngine";
import type {CalendarProject} from "../calendar/vendor/domain/types";
import {emptyTavernLibrary,normalizeTavernLibrary,tavernStorageKey,type TavernLibrary} from "./tavernModel";
import {bookingStorageKey,emptyBookingRegister,normalizeBookingRegister,createBooking,bookingStatus,assertCatalogBookings,type BookingInput,type BookingClock,type BookingRegister} from "./tavernBookingModel";
export {assertCatalogBookings};
export type CampaignClock=BookingClock&{project:CalendarProject};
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
 const work=async()=>{if(!await valid())throw Error("scope");const next=normalizeBookingRegister(change(readBookings(roomId)));writeRegister(localStorage,bookingStorageKey(roomId),next);return next;};
 return withTavernLock(roomId,work);
}
export async function reserveRoom(roomId:string,tavernId:string,itemId:string,input:BookingInput,expected:BookingClock,valid:()=>Promise<boolean>){
 return modify(roomId,valid,reg=>{
  const clock=readCampaignClock(roomId);if(!clock||clock.signature!==expected.signature||clock.day!==expected.day)throw Error("bookingConflict");
  const raw=localStorage.getItem(tavernStorageKey(roomId));if(!raw)throw Error("bookingConflict");
  const lib:TavernLibrary=readRegister(localStorage,tavernStorageKey(roomId),emptyTavernLibrary,normalizeTavernLibrary),tavern=lib.establishments.find(t=>t.id===tavernId),item=tavern?.items.find(i=>i.id===itemId);
  if(!tavern||!item)throw Error("bookingConflict");
  const booking=createBooking(reg,tavern,item,input,clock,crypto.randomUUID(),campaignDayLabel(clock,input.start),campaignDayLabel(clock,input.start+input.nights));
  return {...reg,bookings:[...reg.bookings,booking]};
 });
}
export async function changeBooking(roomId:string,id:string,action:"cancel"|"remove",valid:()=>Promise<boolean>){
 return modify(roomId,valid,reg=>{
  const booking=reg.bookings.find(b=>b.id===id);if(!booking)throw Error("bookingConflict");
  const status=bookingStatus(booking,readCampaignClock(roomId));
  if(action==="remove"){if(status!=="ended"&&status!=="cancelled")throw Error("bookingConflict");return {...reg,bookings:reg.bookings.filter(b=>b.id!==id)};}
  if(status==="ended"||status==="cancelled")throw Error("bookingConflict");
  return {...reg,bookings:reg.bookings.map(b=>b.id===id?{...b,cancelled:true}:b)};
 });
}
