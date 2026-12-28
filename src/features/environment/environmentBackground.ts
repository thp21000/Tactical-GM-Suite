import {LOCAL_FOG_RENDER_ISOLATION,localFogViewportAllowed,nativeFogConfigured} from "./nativeFogRenderIsolation";
import {renderTelemetry} from "./renderTelemetry";
import {isPaused,renderPolicy} from "./environmentSafetyModel";
import {reducedMotion,watchMotion,cleanupRender,watchRenderRefresh} from "./environmentLocalSafety";
import OBR,{type Metadata} from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribeSceneMetadata,subscribeSceneReady,subscribeSceneGrid} from "../../core/obr/sdkEvents";
import {LOCAL_WEATHER_KEY,WEATHER_SCENE_KEY,qualityOf} from "./weatherSceneModel";
import {ZONE_SCENE_KEY} from "./zoneModel";
import {CONTEXT_CONFIG_KEY,CONTEXT_ACTIVE_KEY} from "./contextAmbienceModel";
import {blendWeatherFrames,weatherNeedsTransition,type WeatherRenderFrame} from "./weatherRenderFrame";
import {createContextExpiry} from "./contextAmbienceService";
import {createRenderQueue,createRenderRecovery} from "./environmentRenderQueue";
import {renderEnvironment,weatherZoneKey} from "./environmentRenderInputs";
let initialized=false;
export function setupEnvironmentBackground(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  let clearRendererCache:(()=>void)|undefined;
  let frame:WeatherRenderFrame=[],frameScope="",seen="",signature="",epoch=0;
  let qualitySeen="",pauseSeen=false,rawSeen="",nativeSeen=false;
  let sceneMeta:Metadata|null=null,gridDpi:number|null=null,gridRevision=0;
  const quality=()=>readPreferences().moduleStates[MODULE_IDS.ENVIRONMENT]===true?qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY)):"off";
  const queue=createRenderQueue(async(valid,pending,wait)=>{
   renderTelemetry.increment("weather","runs");
   const room=OBR.room.id,scene=epoch,current=()=>valid()&&scene===epoch&&room===OBR.room.id;
   try{
   if(!current()||!await OBR.scene.isReady()||!current())return;
   const read=sceneMeta??await OBR.scene.getMetadata();if(!current())return;
   sceneMeta??=read;const metadata=sceneMeta;
   expiry.update(metadata);
   const {frame:target,zones,weatherKey}=renderEnvironment(metadata),q=renderPolicy(quality(),isPaused(metadata)||!localFogViewportAllowed(metadata,"weather"),reducedMotion()).weather;
   let dpi=150;
   if(q!=="off"){
    const version=gridRevision,raw=gridDpi??await OBR.scene.grid.getDpi();
    if(!current()||version!==gridRevision)return;
    dpi=Number.isFinite(raw)&&raw>0?raw:150;gridDpi=dpi;
   }
   const next=JSON.stringify([scene,room,q,q==="off"?null:[weatherKey,dpi]]);if(next===signature){renderTelemetry.increment("weather","skipped");return;}
   const {reconcileWeather,clearWeatherRenderCache}=await import("./environmentWeatherRenderer");if(!current())return;
   clearRendererCache=clearWeatherRenderCache;
   signature="";
   const scope=JSON.stringify([scene,room,q,dpi,weatherZoneKey(zones)]),previous=frameScope===scope?frame:null;
   if(previous&&q!=="off"&&weatherNeedsTransition(previous,target)){
    for(let step=1;step<=6;step++){
     if(!current())return;
     const intermediate=blendWeatherFrames(previous,target,step/6);
     await reconcileWeather(intermediate,q,dpi,zones,current);
     if(!current())return;frame=intermediate;frameScope=scope;
     if(pending())return;
     if(step<6)await wait(200);
     if(!current()||pending())return;
    }
   }else{
    await reconcileWeather(target,q,dpi,zones,current);
    if(!current())return;frame=target;frameScope=scope;
   }
   if(current()){signature=next;recovery.reset();}
   }catch(error){if(current()){clearRendererCache?.();signature="";frameScope="";frame=[];sceneMeta=null;gridDpi=null;await cleanupRender("localWeather",current);if(current())recovery.fail();}throw error;}
  },error=>{renderTelemetry.increment("weather","errors");signature="";console.warn("[TGM Environment]",error);});
  const recovery=createRenderRecovery(()=>{renderTelemetry.increment("weather","retries");queue.schedule();});
  watchRenderRefresh(()=>{clearRendererCache?.();renderTelemetry.increment("weather","refreshes");recovery.reset();signature="";frameScope="";frame=[];sceneMeta=null;gridDpi=null;gridRevision++;queue.schedule(true);});
  const expiry=createContextExpiry(()=>queue.schedule());
  subscribeSceneReady(()=>{clearRendererCache?.();recovery.reset();queue.invalidate();expiry.clear();epoch++;signature="";frameScope="";frame=[];seen="";rawSeen="";sceneMeta=null;gridDpi=null;gridRevision++;queue.schedule();});
  subscribeSceneMetadata(meta=>{
   sceneMeta=meta;expiry.update(meta);const paused=isPaused(meta),native=nativeFogConfigured(meta),hard=paused!==pauseSeen||native!==nativeSeen;pauseSeen=paused;nativeSeen=native;
   const raw=JSON.stringify([paused,native,meta[WEATHER_SCENE_KEY]??null,meta[ZONE_SCENE_KEY]??null,meta[CONTEXT_CONFIG_KEY]??null,meta[CONTEXT_ACTIVE_KEY]??null]);
   if(raw===rawSeen)return;rawSeen=raw;
   const next=JSON.stringify([paused,native,renderEnvironment(meta).weatherKey]);
   if(next!==seen){seen=next;if(quality()!=="off")queue.schedule(hard);}
  });
  subscribeSceneGrid(()=>{gridDpi=null;gridRevision++;if(quality()!=="off")queue.schedule(true);});
  window.addEventListener("storage",e=>{if(e.key===LOCAL_FOG_RENDER_ISOLATION||e.key===null){recovery.reset();signature="";queue.schedule(true);}if(e.key===null||e.key===LOCAL_WEATHER_KEY||e.key===STORAGE_KEYS.PREFERENCES){const q=quality();if(q!==qualitySeen){qualitySeen=q;recovery.reset();queue.schedule(true);}}});
  watchMotion(()=>queue.schedule(true));qualitySeen=quality();queue.schedule();
 });
}
