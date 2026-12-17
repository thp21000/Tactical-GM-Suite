import OBR,{type Metadata} from "@owlbear-rodeo/sdk";
import {commitEnvironmentScene} from "./environmentSceneWrite";
import {FX_EVENT_KEY,parseEvent,eventReserved} from "./environmentFxModel";
import {ZONE_SCENE_KEY,parseZones} from "./zoneModel";
import {isPaused} from "./environmentSafetyModel";
import {readCalendarClock} from "./calendarBridge";
import {EVENT_SCHEDULE_KEY,parseEventSchedule,calendarEventMinute,planScheduledEvents,scheduledPlayback,type EventSchedule,type ScheduledEvent} from "./eventScheduleModel";
const zoneEnabled=(meta:Metadata,id:string)=>parseZones(meta[ZONE_SCENE_KEY]).zones.some(z=>z.id===id&&z.enabled);
async function readContext(current:()=>boolean){
 if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current())return null;
 const owner=await OBR.player.getId();if(!current())return null;
 const meta=await OBR.scene.getMetadata();if(!current())return null;
 const raw=meta[EVENT_SCHEDULE_KEY],config=parseEventSchedule(raw);
 // Do not silently overwrite malformed data.
 if(raw!==undefined&&raw!==null&&!config)return null;
 return {owner,meta,raw,config};
}
export async function editEventSchedule(expected:EventSchedule|null,action:{kind:"add";entry:ScheduledEvent}|{kind:"remove";id:string}|{kind:"takeover"},current:()=>boolean){
 const ctx=await readContext(current);if(!ctx||JSON.stringify(ctx.config)!==JSON.stringify(expected))return false;
 const {owner,meta,raw,config}=ctx;
 if(config&&config.owner!==owner&&action.kind!=="takeover")return false;
 let next:EventSchedule;
 if(action.kind==="takeover"){
  if(!config)return false;next={...config,owner};
 }else if(action.kind==="remove"){
  if(!config||!config.entries.some(e=>e.id===action.id))return false;
  next={...config,entries:config.entries.filter(e=>e.id!==action.id)};
 }else{
  const time=await readCalendarClock();if(!current()||!time)return false;
  const minute=calendarEventMinute(time);
  if(minute===null||action.entry.nextMinute<=minute||action.entry.zoneId&&!zoneEnabled(meta,action.entry.zoneId))return false;
  next={v:1,owner,entries:[...(config?.entries??[]),action.entry]};
 }
 const checked=parseEventSchedule(next);if(!checked)return false;
 return commitEnvironmentScene({[EVENT_SCHEDULE_KEY]:raw},{[EVENT_SCHEDULE_KEY]:checked},current,fresh=>action.kind!=="add"||!action.entry.zoneId||zoneEnabled(fresh,action.entry.zoneId));
}
export async function runEventSchedule(current:()=>boolean){
 // A competing writer can invalidate the final optimistic check. Re-read
 // boundedly and consume reached occurrences without replaying the lost cue.
 // Never retry across a stale scene, role or Calendar revision.
 let suppressLaunch=false;
 for(let attempt=0;attempt<3&&current();attempt++){
  const ctx=await readContext(current);if(!ctx?.config||ctx.config.owner!==ctx.owner||!ctx.config.entries.length)return;
  const time=await readCalendarClock();if(!time||!current())return;
  const minute=calendarEventMinute(time);if(minute===null)return;
  const {meta,raw,config}=ctx,now=Date.now();
  const blocked=suppressLaunch||isPaused(meta)||eventReserved(parseEvent(meta[FX_EVENT_KEY]),now);
  const plan=planScheduledEvents(config,minute,blocked,id=>zoneEnabled(meta,id));if(!plan)return;
  const next=parseEventSchedule(plan.config);if(!next)return;
  const launch=plan.launch?scheduledPlayback(plan.launch.entry,plan.launch.due,Date.now()):null;
  if(plan.launch&&!launch)return;
  const expected:Record<string,unknown>={[EVENT_SCHEDULE_KEY]:raw};
  if(launch)expected[FX_EVENT_KEY]=meta[FX_EVENT_KEY];
  // When consuming only, do not contend on the unrelated active event key.
  const ok=await commitEnvironmentScene(expected,{[EVENT_SCHEDULE_KEY]:next,...(launch?{[FX_EVENT_KEY]:launch}:{})},current,fresh=>!launch||!isPaused(fresh)&&!eventReserved(parseEvent(fresh[FX_EVENT_KEY]),Date.now())&&(!launch.zoneId||zoneEnabled(fresh,launch.zoneId)));
  if(ok||!current())return;
  suppressLaunch=true;
 }
}
