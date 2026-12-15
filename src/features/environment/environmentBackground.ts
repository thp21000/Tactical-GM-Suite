import OBR from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribeSceneMetadata,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {LOCAL_WEATHER_KEY,WEATHER_SCENE_KEY,parseWeather,qualityOf} from "./weatherSceneModel";
import {blendWeatherFrames,weatherFrame,type WeatherRenderFrame} from "./weatherRenderFrame";
import {ZONE_SCENE_KEY,parseZones} from "./zoneModel";
import {effectiveEnvironment,CONTEXT_CONFIG_KEY,CONTEXT_ACTIVE_KEY} from "./contextAmbienceModel";
import {createContextExpiry} from "./contextAmbienceService";
let initialized=false;
export function setupEnvironmentBackground(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  let frame:WeatherRenderFrame=[],frameScope="",seen="";
  let epoch=0,request=0,signature="",timer:ReturnType<typeof setTimeout>|undefined,queue=Promise.resolve();
  const schedule=()=>{
   const ticket=++request;if(timer!==undefined)clearTimeout(timer);
   timer=setTimeout(()=>{
    queue=queue.catch(()=>undefined).then(async()=>{
     const room=OBR.room.id,scene=epoch;
     const current=()=>scene===epoch&&room===OBR.room.id&&ticket===request;
     if(!current()||!await OBR.scene.isReady()||!current())return;
     const metadata=await OBR.scene.getMetadata();if(!current())return;
     const quality=readPreferences().moduleStates[MODULE_IDS.ENVIRONMENT]===true?qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY)):"off";
     expiry.update(metadata);
     const state=effectiveEnvironment(metadata).weather,zones=parseZones(metadata[ZONE_SCENE_KEY]);
     const rawDpi=await OBR.scene.grid.getDpi();if(!current())return;
     const dpi=Number.isFinite(rawDpi)&&rawDpi>0?rawDpi:150;
     const next=JSON.stringify([scene,room,state,quality,dpi,zones]);if(next===signature)return;
     // Lazy load the GPU code only when needed; also reconcile orphans on disabled reload.
     const {reconcileWeather}=await import("./environmentWeatherRenderer");
     if(!current())return;
     // A canceled reconciliation may have partially changed the scene; do not
     // let the last successful signature suppress repair on the next pass.
     signature="";
     const scope=JSON.stringify([scene,room,quality,dpi,zones]),target=weatherFrame(state);
     const previous=frameScope===scope?frame:null;
     if(previous&&quality!=="off"&&JSON.stringify(previous)!==JSON.stringify(target)){
      // Bounded local-only fade. Preserve the last completed intermediate frame
      // when a new weather request cancels this one.
      for(let step=1;step<=6;step++){
       if(!current())return;
       const intermediate=blendWeatherFrames(previous,target,step/6);
       await reconcileWeather(intermediate,quality,dpi,zones,current);
       if(scene===epoch&&room===OBR.room.id){frame=intermediate;frameScope=scope;}
       if(step<6)await new Promise<void>(resolve=>setTimeout(resolve,200));
      }
     }else{
      await reconcileWeather(target,quality,dpi,zones,current);
      if(scene===epoch&&room===OBR.room.id){frame=target;frameScope=scope;}
     }
     if(current())signature=next;
    }).catch(error=>{signature="";console.warn("[TGM Environment]",error);});
   },100);
  };
  const expiry=createContextExpiry(schedule);
  subscribeSceneReady(()=>{expiry.clear();epoch++;signature="";frameScope="";frame=[];seen="";schedule();});
  subscribeSceneMetadata(metadata=>{const next=JSON.stringify([metadata[WEATHER_SCENE_KEY]??null,metadata[ZONE_SCENE_KEY]??null,metadata[CONTEXT_CONFIG_KEY]??null,metadata[CONTEXT_ACTIVE_KEY]??null]);if(next!==seen){seen=next;schedule();}});
  OBR.scene.grid.onChange(schedule);
  window.addEventListener("storage",event=>{if(event.key===null||event.key===LOCAL_WEATHER_KEY||event.key===STORAGE_KEYS.PREFERENCES)schedule();});
  schedule();
 });
}
