import OBR from "@owlbear-rodeo/sdk";
import {advanceCalendarTime} from "./vendor/calendar/advanceCalendarMinute";
import {processAutomaticEventNotifications} from "./vendor/calendar/automaticEventNotifications";
import {saveCalendarProject} from "./vendor/storage/calendarStorage";
import {sanitizeCalendarProject} from "./vendor/importExport/calendarImportExport";
import {notificationToPopupPayload,openLocalPopupNotification,sendPopupNotificationToPlayers} from "./vendor/obr/popupNotifications";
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
  const batches:Array<{advanced:ReturnType<typeof advanceCalendarTime>;processed:ReturnType<typeof processAutomaticEventNotifications>}>= [];
  let final=previous;
  for(let remaining=minutes;remaining>0;){
   const step=minuteSteps?1:remaining,advanced=advanceCalendarTime(final,step),processed=processAutomaticEventNotifications(final,advanced.project);
   final=processed.project;batches.push({advanced,processed});remaining-=step;
  }
  if(!valid()||localStorage.getItem(key)!==raw)return false;
  if(!saveCalendarProject(final,key).ok)return false;
  for(const {advanced,processed} of batches){
  const project=processed.project,now=project.currentTime;
  const date=absoluteDayToCalendarDate(now,project.calendarSystem),dateLabel=[date.weekdayName??"",date.dayOfMonth,date.monthName,date.year].join(" ").trim();
  for(const n of advanced.notifications)if(valid())void openLocalPopupNotification(notificationToPopupPayload(project,n,now)).catch(console.warn);
  for(const effect of processed.effects){
   if(!valid())break;
   const event=effect.event;
   if(effect.channel==="gm"){
    const title=t(project.locale,effect.type==="weather"?"automaticNotifications.weatherGmTitle":"automaticNotifications.moonGmTitle").replace("{name}",event.name);
    void openLocalPopupNotification({type:effect.type,audience:"gm",title,body:event.gmDescription?.trim()||event.summary||event.name,date:dateLabel,icon:event.icon,summary:event.summary,gmDescription:event.gmDescription}).catch(console.warn);
   }else if(effect.channel==="players"){
    void sendPopupNotificationToPlayers({type:effect.type,audience:"players",title:event.name,body:event.playerDescription?.trim()||event.summary||event.name,date:dateLabel,icon:event.icon,summary:event.summary,playerDescription:event.playerDescription}).catch(console.warn);
   }
  }
  }
  return true;
 };
 return navigator.locks?.request?navigator.locks.request("tgm-calendar-time-write:"+room,work):work();
}
