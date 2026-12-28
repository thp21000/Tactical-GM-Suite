import OBR from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribeSceneReady,subscribeSceneMetadata,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {subscribeCalendarProjectUpdates} from "../calendar/vendor/storage/projectSync";
import {EVENT_SCHEDULE_KEY,parseEventSchedule} from "./eventScheduleModel";
export function startEventScheduleBackground(){
 let epoch=0,revision=0,seen="",hasEntries:boolean|undefined,role:string|undefined;
 let timer:ReturnType<typeof setTimeout>|undefined,queue=Promise.resolve();
 const enabled=()=>{const p=readPreferences().moduleStates;return p[MODULE_IDS.ENVIRONMENT]===true&&p[MODULE_IDS.CALENDAR]===true;};
 const refresh=()=>{
  const ticket=++revision;if(timer!==undefined)clearTimeout(timer);
  timer=undefined;
  if(!enabled()||hasEntries===false||role==="PLAYER")return;
  timer=setTimeout(()=>{timer=undefined;const scene=epoch,room=OBR.room.id;
   const current=()=>ticket===revision&&scene===epoch&&room===OBR.room.id&&enabled();
   queue=queue.catch(()=>undefined).then(async()=>{
    if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current())return;
    if(hasEntries===undefined){
     const meta=await OBR.scene.getMetadata();if(!current())return;
     if(!parseEventSchedule(meta[EVENT_SCHEDULE_KEY])?.entries.length)return;
    }
    const {runEventSchedule}=await import("./eventScheduleService");
    if(current())await runEventSchedule(current);
   }).catch(error=>console.warn("[TGM event schedule]",error));
  },180);
 };
 subscribeSceneReady(()=>{epoch++;seen="";hasEntries=undefined;refresh();});
 subscribeSceneMetadata(meta=>{const raw=meta[EVENT_SCHEDULE_KEY],next=JSON.stringify(raw??null);hasEntries=!!parseEventSchedule(raw)?.entries.length;if(next!==seen){seen=next;refresh();}});
 subscribePlayerChange(player=>{if(role!==player.role){role=player.role;refresh();}});
 subscribeCalendarProjectUpdates(msg=>{if(msg.storageKey==="tgm-calendar.project."+OBR.room.id)refresh();});
 window.addEventListener("storage",e=>{if(e.key===null||e.key===STORAGE_KEYS.PREFERENCES)refresh();});
 refresh();
}
