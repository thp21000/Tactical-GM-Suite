import {isPaused,renderPolicy} from "./environmentSafetyModel";
import {reducedMotion,watchMotion,cleanupRender,watchRenderRefresh} from "./environmentLocalSafety";
import OBR from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribeSceneMetadata,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {LOCAL_WEATHER_KEY,qualityOf} from "./weatherSceneModel";
import {blendWeatherFrames,type WeatherRenderFrame} from "./weatherRenderFrame";
import {createContextExpiry} from "./contextAmbienceService";
import {createRenderQueue,createRenderRecovery} from "./environmentRenderQueue";
import {renderEnvironment,weatherZoneKey} from "./environmentRenderInputs";
let initialized=false;
export function setupEnvironmentBackground(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  let frame:WeatherRenderFrame=[],frameScope="",seen="",signature="",epoch=0;
  let qualitySeen="",pauseSeen=false;
  const quality=()=>readPreferences().moduleStates[MODULE_IDS.ENVIRONMENT]===true?qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY)):"off";
  const queue=createRenderQueue(async(valid,pending)=>{
   const room=OBR.room.id,scene=epoch,current=()=>valid()&&scene===epoch&&room===OBR.room.id;
   try{
   if(!current()||!await OBR.scene.isReady()||!current())return;
   const metadata=await OBR.scene.getMetadata();if(!current())return;
   expiry.update(metadata);
   const {frame:target,zones,weatherKey}=renderEnvironment(metadata),q=renderPolicy(quality(),isPaused(metadata),reducedMotion()).weather;
   const rawDpi=q==="off"?150:await OBR.scene.grid.getDpi();if(!current())return;
   const dpi=Number.isFinite(rawDpi)&&rawDpi>0?rawDpi:150;
   const next=JSON.stringify([scene,room,q,q==="off"?null:[weatherKey,dpi]]);if(next===signature)return;
   const {reconcileWeather}=await import("./environmentWeatherRenderer");if(!current())return;
   signature="";
   const scope=JSON.stringify([scene,room,q,dpi,weatherZoneKey(zones)]),previous=frameScope===scope?frame:null;
   if(previous&&q!=="off"&&JSON.stringify(previous)!==JSON.stringify(target)){
    for(let step=1;step<=6;step++){
     if(!current())return;
     const intermediate=blendWeatherFrames(previous,target,step/6);
     await reconcileWeather(intermediate,q,dpi,zones,current);
     if(!current())return;frame=intermediate;frameScope=scope;
     if(pending())return;
     if(step<6)await new Promise<void>(resolve=>setTimeout(resolve,200));
     if(pending())return;
    }
   }else{
    await reconcileWeather(target,q,dpi,zones,current);
    if(!current())return;frame=target;frameScope=scope;
   }
   if(current()){signature=next;recovery.reset();}
   }catch(error){if(current()){signature="";frameScope="";frame=[];await cleanupRender("localWeather",current);if(current())recovery.fail();}throw error;}
  },error=>{signature="";console.warn("[TGM Environment]",error);});
  const recovery=createRenderRecovery(()=>queue.schedule());
  watchRenderRefresh(()=>{recovery.reset();signature="";frameScope="";frame=[];queue.schedule(true);});
  const expiry=createContextExpiry(()=>queue.schedule());
  subscribeSceneReady(()=>{recovery.reset();queue.invalidate();expiry.clear();epoch++;signature="";frameScope="";frame=[];seen="";queue.schedule();});
  subscribeSceneMetadata(meta=>{
   expiry.update(meta);const paused=isPaused(meta),hard=paused!==pauseSeen;pauseSeen=paused;
   const next=JSON.stringify([paused,renderEnvironment(meta).weatherKey]);
   if(next!==seen){seen=next;if(quality()!=="off")queue.schedule(hard);}
  });
  OBR.scene.grid.onChange(()=>{if(quality()!=="off")queue.schedule();});
  window.addEventListener("storage",e=>{if(e.key===null||e.key===LOCAL_WEATHER_KEY||e.key===STORAGE_KEYS.PREFERENCES){const q=quality();if(q!==qualitySeen){qualitySeen=q;recovery.reset();queue.schedule(true);}}});
  watchMotion(()=>queue.schedule(true));qualitySeen=quality();queue.schedule();
 });
}
