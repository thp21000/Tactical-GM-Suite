import {validateEventSteps} from "./eventPresets.ts";
import {parseEvent,type EnvironmentEvent,type EventStep} from "./environmentFxModel.ts";
export const EVENT_SCHEDULE_KEY="fr.quentin.tactical-gm-suite/environment/eventSchedule";
export const MAX_EVENT_SCHEDULES=8,EVENT_GRACE_MINUTES=15;
const DAY=1440,BOUND=1_000_000_000_000;
export type ScheduledEvent={id:string;nextMinute:number;repeat:"once"|"daily";zoneId?:string;steps:EventStep[]};
export type EventSchedule={v:1;owner:string;entries:ScheduledEvent[]};
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const text=(x:unknown,max:number):x is string=>typeof x==="string"&&x.trim().length>0&&x.length<=max;
const safeMinute=(x:unknown):x is number=>typeof x==="number"&&Number.isSafeInteger(x)&&Math.abs(x)<=BOUND;
export function calendarEventMinute(time:{absoluteDay:number;hour:number;minute:number}):number|null{
 if(!Number.isSafeInteger(time.absoluteDay)||!Number.isInteger(time.hour)||time.hour<0||time.hour>23||!Number.isInteger(time.minute)||time.minute<0||time.minute>59)return null;
 const n=time.absoluteDay*DAY+time.hour*60+time.minute;return safeMinute(n)?n:null;
}
export function parseEventSchedule(raw:unknown):EventSchedule|null{
 if(!record(raw)||raw.v!==1||!text(raw.owner,128)||!Array.isArray(raw.entries)||raw.entries.length>MAX_EVENT_SCHEDULES)return null;
 const entries:ScheduledEvent[]=[];
 for(const e of raw.entries){
  if(!record(e)||!text(e.id,36)||entries.some(p=>p.id===e.id)||!safeMinute(e.nextMinute)||(e.repeat!=="once"&&e.repeat!=="daily")||e.zoneId!==undefined&&!text(e.zoneId,64))return null;
  const steps=validateEventSteps(e.steps);if(!steps)return null;
  entries.push({id:e.id,nextMinute:e.nextMinute,repeat:e.repeat,...(typeof e.zoneId==="string"?{zoneId:e.zoneId}:{}),steps});
 }
 return {v:1,owner:raw.owner,entries};
}
export function scheduleClock(minute:number){
 const day=Math.floor(minute/DAY),m=minute-day*DAY;
 return {day,hour:Math.floor(m/60),minute:m%60};
}
// All reached occurrences are consumed. Daily rules retain a monotonically
// increasing next minute, including after rewind, reload or skipped events.
// Only the latest eligible occurrence is played; ties keep list order.
export function planScheduledEvents(config:EventSchedule,nowMinute:number,blocked:boolean,zoneEnabled:(id:string)=>boolean){
 if(!safeMinute(nowMinute))return null;
 const entries:ScheduledEvent[]=[],eligible:{entry:ScheduledEvent;due:number}[]=[];
 let changed=false;
 for(const entry of config.entries){
  if(entry.nextMinute>nowMinute){entries.push(entry);continue;}
  changed=true;
  const due=entry.repeat==="daily"?entry.nextMinute+Math.floor((nowMinute-entry.nextMinute)/DAY)*DAY:entry.nextMinute;
  if(entry.repeat==="daily"&&safeMinute(due+DAY))entries.push({...entry,nextMinute:due+DAY});
  if(!blocked&&nowMinute-due<=EVENT_GRACE_MINUTES&&(!entry.zoneId||zoneEnabled(entry.zoneId)))eligible.push({entry,due});
 }
 if(!changed)return null;
 eligible.sort((a,b)=>b.due-a.due);
 return {config:{...config,entries},launch:eligible[0]??null};
}
export function scheduledPlayback(entry:ScheduledEvent,due:number,start:number):EnvironmentEvent|null{
 return parseEvent({v:1,id:"s-"+entry.id+"-"+due,origin:"calendar",...entry.steps[0],start,...(entry.zoneId?{zoneId:entry.zoneId}:{}),...(entry.steps.length>1?{steps:entry.steps.slice(1)}:{})});
}
