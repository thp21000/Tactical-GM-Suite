import {keepOverrides} from "./weatherEffectSettings";
import {commitEnvironmentScene} from "./environmentSceneWrite";
import OBR from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribePlayerChange,subscribeSceneMetadata,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {jsonBytes,ROOM_LIMIT_BYTES} from "../../core/storage/roomBudget";
import {subscribeCalendarProjectUpdates} from "../calendar/vendor/storage/projectSync";
import {WEATHER_SCENE_KEY,parseWeather} from "./weatherSceneModel";
import {projectCalendarWeather} from "./calendarWeatherProjection";
let initialized=false;
export function setupEnvironmentCalendarSync(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  let epoch=0,request=0,timer:ReturnType<typeof setTimeout>|undefined,queue=Promise.resolve(),seen="";
  const enabled=()=>{const p=readPreferences().moduleStates;return p[MODULE_IDS.ENVIRONMENT]===true&&p[MODULE_IDS.CALENDAR]===true;};
  const schedule=()=>{
   const ticket=++request;if(timer!==undefined)clearTimeout(timer);
   timer=setTimeout(()=>{
    queue=queue.catch(()=>undefined).then(async()=>{
     const room=OBR.room.id,scene=epoch;
     const current=()=>scene===epoch&&room===OBR.room.id&&ticket===request&&enabled();
     if(!current()||!await OBR.scene.isReady()||!current())return;
     const [role,self]=await Promise.all([OBR.player.getRole(),OBR.player.getId()]);
     if(!current()||role!=="GM")return;
     const metadata=await OBR.scene.getMetadata();if(!current())return;
     const raw=metadata[WEATHER_SCENE_KEY],state=parseWeather(raw);
     if(state.auto?.owner!==self)return;
     // Load the private Calendar reader only for an active, authorized controller.
     const {readCalendarClimate}=await import("./calendarBridge");if(!current())return;
     const preview=await readCalendarClimate(readPreferences().language);if(!current()||!preview?.climate.weatherState)return;
     const projected=projectCalendarWeather(preview.climate,self);
     const next=parseWeather({...projected,effects:keepOverrides(state.effects,projected.kinds),style:state.style});
     if(JSON.stringify(state)===JSON.stringify(next))return;
     if(await OBR.player.getRole()!=="GM"||!current()||!await OBR.scene.isReady()||!current())return;
     const latest=await OBR.scene.getMetadata();
     if(!current()||JSON.stringify(latest[WEATHER_SCENE_KEY])!==JSON.stringify(raw))return;
     if(jsonBytes({...latest,[WEATHER_SCENE_KEY]:next})>=ROOM_LIMIT_BYTES)throw Error("sceneQuota");
     if(current())await commitEnvironmentScene({[WEATHER_SCENE_KEY]:raw},{[WEATHER_SCENE_KEY]:next},current);
    }).catch(error=>console.warn("[TGM Environment Calendar]",error));
   },450);
  };
  subscribeSceneReady(()=>{epoch++;seen="";schedule();});
  subscribeSceneMetadata(metadata=>{
   const signature=JSON.stringify(metadata[WEATHER_SCENE_KEY]??null);
   if(signature!==seen){seen=signature;schedule();}
  });
  let role:string|undefined;
  subscribePlayerChange(player=>{if(player.role!==role){role=player.role;schedule();}});
  subscribeCalendarProjectUpdates(message=>{if(message.storageKey==="tgm-calendar.project."+OBR.room.id)schedule();});
  window.addEventListener("storage",event=>{if(event.key===null||event.key===STORAGE_KEYS.PREFERENCES)schedule();});
  schedule();
 });
}
