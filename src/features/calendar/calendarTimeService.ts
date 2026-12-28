import OBR from "@owlbear-rodeo/sdk";
import {advanceCalendarTime} from "./vendor/calendar/advanceCalendarMinute";
import {processAutomaticEventNotifications} from "./vendor/calendar/automaticEventNotifications";
import {saveCalendarProject} from "./vendor/storage/calendarStorage";
import {sanitizeCalendarProject} from "./vendor/importExport/calendarImportExport";
import {notificationToPopupPayload,openLocalPopupNotification,sendPopupNotificationToPlayers,type PopupNotificationPayload} from "./vendor/obr/popupNotifications";
import {collectAdvanceOutputs} from "./calendarAdvanceOutputs";
import {absoluteDayToCalendarDate} from "./vendor/calendar/dateEngine";
import type {CalendarProject} from "./vendor/domain/types";
import {t} from "./vendor/i18n/messages";
// Both explicit phase changes and automatic ticks use the same local transaction.
// The long-lived clock election uses a different lock name.
export async function advanceStoredCalendar(room:string,current:()=>boolean,delta:(project:CalendarProject)=>number|null,minuteSteps=false){
 const valid=()=>current()&&OBR.room.id===room;
 const work=async()=>{
  if(!valid()||await OBR.player.getRole()!=="GM"||!valid())return false;
  const key="tgm-calendar.project."+room,raw=localStorage.getItem(key);if(!raw)return false;
  const parsed=sanitizeCalendarProject(JSON.parse(raw));if(!parsed.ok)return false;
  const previous=parsed.project,minutes=delta(previous);
  if(minutes===null)return false;if(minutes===0)return true;
  if(!Number.isInteger(minutes)||minutes<0||minutes>1440)return false;
  // At high clock rates, process every intermediate minute and its event
  // lifecycle, but save and publish the final project once per timer tick.
  // Materialize only notification payloads. Do not retain a full historical
  // project for every intermediate minute of accelerated time.
  type Delivery={remote:boolean;payload:PopupNotificationPayload};
  const {project:final,outputs}=collectAdvanceOutputs<CalendarProject,Delivery>(previous,minutes,minuteSteps,(project,step)=>{
   const advanced=advanceCalendarTime(project,step),processed=processAutomaticEventNotifications(project,advanced.project);
   const next=processed.project,now=next.currentTime;
   const deliveries:Delivery[]=advanced.notifications.map(n=>({remote:false,payload:notificationToPopupPayload(next,n,now)}));
   if(processed.effects.length){
    const date=absoluteDayToCalendarDate(now,next.calendarSystem),dateLabel=[date.weekdayName??"",date.dayOfMonth,date.monthName,date.year].join(" ").trim();
    for(const effect of processed.effects){
     const event=effect.event;
     if(effect.channel==="gm"){
      const title=t(next.locale,effect.type==="weather"?"automaticNotifications.weatherGmTitle":"automaticNotifications.moonGmTitle").replace("{name}",event.name);
      deliveries.push({remote:false,payload:{type:effect.type,audience:"gm",title,body:event.gmDescription?.trim()||event.summary||event.name,date:dateLabel,icon:event.icon,summary:event.summary,gmDescription:event.gmDescription}});
     }else{
      deliveries.push({remote:true,payload:{type:effect.type,audience:"players",title:event.name,body:event.playerDescription?.trim()||event.summary||event.name,date:dateLabel,icon:event.icon,summary:event.summary,playerDescription:event.playerDescription}});
     }
    }
   }
   return {project:next,outputs:deliveries};
  });
  if(!valid()||localStorage.getItem(key)!==raw)return false;
  if(!saveCalendarProject(final,key).ok)return false;
  for(const delivery of outputs){
   if(!valid())break;
   void (delivery.remote?sendPopupNotificationToPlayers(delivery.payload):openLocalPopupNotification(delivery.payload)).catch(console.warn);
  }
  return true;
 };
 return navigator.locks?.request?navigator.locks.request("tgm-calendar-time-write:"+room,work):work();
}
