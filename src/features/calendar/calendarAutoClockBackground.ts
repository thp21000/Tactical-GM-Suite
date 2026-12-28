import OBR from "@owlbear-rodeo/sdk";
import {subscribePlayerChange,subscribeSceneMetadata,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {SOLAR_SCENE_KEY,parseSolar} from "../environment/solarModel";
import {isPaused} from "../environment/environmentSafetyModel";
import {clockStep,type ClockRate} from "./vendor/calendar/autoClockModel";
type Run={room:string;owner:string;rate:ClockRate;epoch:number;retry?:ReturnType<typeof setTimeout>};
let initialized=false;
export function startCalendarAutoClock(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 // Web Locks elect one writer among same-origin background frames/tabs.
 // Fail closed rather than let two clocks advance the same local project.
 if(!navigator.locks)return;
 let active:Run|null=null,epoch=0,request=0,seen="";
 const enabled=()=>{const p=readPreferences().moduleStates;return p[MODULE_IDS.CALENDAR]===true&&p[MODULE_IDS.ENVIRONMENT]===true;};
 const current=(run:Run)=>active===run&&run.room===OBR.room.id&&run.epoch===epoch&&enabled();
 const stop=()=>{if(active?.retry!==undefined)clearTimeout(active.retry);active=null;};
 const signature=(meta:Record<string,unknown>)=>{const state=parseSolar(meta[SOLAR_SCENE_KEY]);return JSON.stringify([state.mode,state.owner,state.clockRate??0,isPaused(meta)]);};
 const advance=async(run:Run,minutes:number)=>{
  if(!current(run)||await OBR.player.getRole()!=="GM"||!current(run)||await OBR.player.getId()!==run.owner||!current(run)||!await OBR.scene.isReady()||!current(run))return false;
  const meta=await OBR.scene.getMetadata();if(!current(run))return false;
  const solar=parseSolar(meta[SOLAR_SCENE_KEY]);if(isPaused(meta)||solar.mode!=="auto"||solar.owner!==run.owner||solar.clockRate!==run.rate)return false;
  // Load the advancement engine only for a valid running clock.
  const {advanceStoredCalendar}=await import("./calendarTimeService");
  if(!current(run))return false;
  return advanceStoredCalendar(run.room,()=>current(run),()=>minutes,true);
 };
 const runClock=async(run:Run)=>{
  try{
   await navigator.locks.request("tgm-calendar-auto-clock:"+run.room,{ifAvailable:true},async lock=>{
    if(!lock||!current(run))return;
    let last=performance.now(),carry=0;
    while(current(run)){
     await new Promise<void>(resolve=>setTimeout(resolve,1000));if(!current(run))break;
     const now=performance.now(),step=clockStep(carry,now-last,run.rate);last=now;carry=step.carry;
     if(step.minutes>0&&current(run)&&!await advance(run,step.minutes))carry=0;
    }
   });
  }catch(error){console.warn("[TGM Calendar clock]",error);}
  if(current(run))run.retry=setTimeout(()=>void runClock(run),5000);
 };
 const refresh=async()=>{
  const ticket=++request,room=OBR.room.id,scene=epoch,valid=()=>ticket===request&&room===OBR.room.id&&scene===epoch;
  try{
   if(!enabled()||!await OBR.scene.isReady()||!valid()||await OBR.player.getRole()!=="GM"||!valid()){if(valid())stop();return;}
   const owner=await OBR.player.getId(),meta=await OBR.scene.getMetadata();if(!valid())return;
   const state=parseSolar(meta[SOLAR_SCENE_KEY]),rate=state.clockRate??0;
   if(!enabled()||isPaused(meta)||state.mode!=="auto"||state.owner!==owner||rate===0){stop();return;}
   if(active&&active.room===room&&active.owner===owner&&active.rate===rate&&active.epoch===scene)return;
   stop();const run={room,owner,rate,epoch:scene};active=run;void runClock(run);
  }catch(error){if(valid())stop();console.warn("[TGM Calendar clock]",error);}
 };
 subscribeSceneReady(()=>{epoch++;seen="";stop();void refresh();});
 subscribeSceneMetadata(meta=>{const next=signature(meta);if(next!==seen){seen=next;void refresh();}});
 let role:string|undefined;
 subscribePlayerChange(player=>{if(role!==player.role){role=player.role;stop();void refresh();}});
 window.addEventListener("storage",event=>{if(event.key===STORAGE_KEYS.PREFERENCES||event.key===null)void refresh();});
 void refresh();
}
