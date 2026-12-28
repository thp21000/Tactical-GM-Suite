import {LOCAL_FOG_RENDER_ISOLATION,localFogViewportAllowed,nativeFogConfigured} from "./nativeFogRenderIsolation";
import {renderTelemetry} from "./renderTelemetry";
import {watchRenderRefresh,reducedMotion,watchMotion} from "./environmentLocalSafety";
import {createRenderRecovery,createRenderInputCache,createRenderQueue} from "./environmentRenderQueue";
import {startEventScheduleBackground} from "./eventScheduleBackground";
import {isPaused,renderPolicy} from "./environmentSafetyModel";
import OBR,{type Metadata} from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribeSceneMetadata,subscribeSceneReady,subscribeSceneGrid} from "../../core/obr/sdkEvents";
import {LOCAL_WEATHER_KEY,WEATHER_SCENE_KEY,qualityOf} from "./weatherSceneModel";
import {ZONE_SCENE_KEY,parseZones,emptyZones} from "./zoneModel";
import {createFxRenderProjection} from "./environmentFxRenderProjection";
import {CONTEXT_CONFIG_KEY,CONTEXT_ACTIVE_KEY} from "./contextAmbienceModel";
import {createContextExpiry} from "./contextAmbienceService";
import {FX_EVENT_KEY,eventPlayback,futureEventDelay,nextFxEventDelay} from "./environmentFxModel";
let initialized=false;
export function setupEnvironmentFxBackground(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  startEventScheduleBackground();
  let clearRendererCache:(()=>void)|undefined;
  let epoch=0,seen="",hardSeen="",signature="",forceRevision=0,appliedForce=0;
  let zoneSeen:string|undefined,zoneFollows=false;
  const metadata=createRenderInputCache<Metadata>(),grid=createRenderInputCache<number>();
  let cacheRoom=OBR.room.id;
  const projection=createFxRenderProjection();
  const clearInputs=()=>{metadata.clear();grid.clear();projection.clear();};
  const preferenceKey=()=>JSON.stringify([readPreferences().moduleStates[MODULE_IDS.ENVIRONMENT]===true,qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY)),reducedMotion()]);
  let preferencesSeen=preferenceKey();
  let tick:ReturnType<typeof setTimeout>|undefined;
  const clearTick=()=>{if(tick!==undefined)clearTimeout(tick);tick=undefined;};
  const schedule=(hard=true)=>{clearTick();queue.schedule(hard);};
  const queue=createRenderQueue(async(valid,pending)=>{
   renderTelemetry.increment("fx","runs");
   const scene=epoch,room=OBR.room.id,current=()=>scene===epoch&&room===OBR.room.id&&valid();
   try{
    if(cacheRoom!==room){clearRendererCache?.();clearInputs();cacheRoom=room;signature="";}
    if(metadata.peek()===undefined||grid.peek()===undefined){
     if(!await OBR.scene.isReady()||!current())return;
    }
    const [meta,rawDpi]=await Promise.all([metadata.read(()=>OBR.scene.getMetadata(),current),grid.read(()=>OBR.scene.grid.getDpi(),current)]);
    if(!current()||meta===undefined||rawDpi===undefined)return;
    const quality=renderPolicy(readPreferences().moduleStates[MODULE_IDS.ENVIRONMENT]===true?qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY)):"off",isPaused(meta)||!localFogViewportAllowed(meta,"fx"),false).fx;
    const reduced=reducedMotion();
    const now=Date.now();
    const {zones,event,follows,key:zoneKey}=projection.read(meta,now);
    if(follows&&quality!=="off")expiry.update(meta);else expiry.clear();
    const phase=eventPlayback(event,now),active=quality!=="off"&&!reduced&&phase.active?phase.event:null;
    const dpi=Number.isFinite(rawDpi)&&rawDpi>0?rawDpi:150;
    const eventZone=active?.zoneId?zones.zones.find(z=>z.id===active.zoneId&&z.enabled):undefined;
    const next=JSON.stringify([scene,room,quality,quality==="off"?null:[zoneKey,active,eventZone?[eventZone.shape,eventZone.operations??[],eventZone.feather]:null,active?phase.alpha:0,dpi,reduced]]);
    const force=forceRevision!==appliedForce,requestedForce=forceRevision;
    if(next!==signature||force){
     const {reconcileFx,clearFxRenderCache}=await import("./environmentFxRenderer");if(!current())return;
     clearRendererCache=clearFxRenderCache;
     signature="";
     await reconcileFx(zones,active,phase.alpha,quality,dpi,reduced,current,force);
     if(!current())return;signature=next;appliedForce=requestedForce;recovery.reset();
    }else{renderTelemetry.increment("fx","skipped");}
    const future=quality!=="off"&&!reduced?futureEventDelay(event,now):0;
    if(!pending()&&(active||future)){
     const after=Date.now();
     tick=setTimeout(()=>{tick=undefined;if(current())schedule(false);},active?nextFxEventDelay(active,after):Math.max(1,event!.start-after));
    }
   }catch(error){
    renderTelemetry.increment("fx","errors");console.warn("[TGM environmental effects]",error);
    if(!current())return;clearRendererCache?.();signature="";clearInputs();
    // Best-effort cleanup: do not leave a previously rendered temporary effect indefinitely.
    if(current())try{if(await OBR.scene.isReady()&&current()){const {reconcileFx}=await import("./environmentFxRenderer");if(current())await reconcileFx(emptyZones(),null,0,"off",150,true,current);}}catch(cleanupError){console.warn("[TGM environmental effects cleanup]",cleanupError);}
    if(current())recovery.fail();
   }
  },error=>console.warn("[TGM environmental effects queue]",error));
  const recovery=createRenderRecovery(()=>{renderTelemetry.increment("fx","retries");clearInputs();schedule();});
  watchRenderRefresh(()=>{clearRendererCache?.();forceRevision++;renderTelemetry.increment("fx","refreshes");recovery.reset();signature="";clearInputs();schedule();});
  const expiry=createContextExpiry(()=>schedule(false));
  subscribeSceneReady(()=>{clearRendererCache?.();recovery.reset();expiry.clear();clearTick();queue.invalidate();epoch++;seen="";hardSeen="";signature="";zoneSeen=undefined;zoneFollows=false;clearInputs();cacheRoom=OBR.room.id;schedule();});
  subscribeSceneMetadata(meta=>{if(cacheRoom!==OBR.room.id){clearRendererCache?.();clearInputs();cacheRoom=OBR.room.id;seen="";hardSeen="";signature="";zoneSeen=undefined;}metadata.replace(meta);const zoneKey=JSON.stringify(meta[ZONE_SCENE_KEY]??null);
   if(zoneKey!==zoneSeen){zoneSeen=zoneKey;zoneFollows=parseZones(meta[ZONE_SCENE_KEY]).zones.some(z=>z.enabled&&z.fx?.weatherResponse);}
   const hardKey=JSON.stringify([zoneKey,meta[FX_EVENT_KEY]??null,isPaused(meta),nativeFogConfigured(meta)]),hard=hardKey!==hardSeen;hardSeen=hardKey;
   const next=JSON.stringify([hardKey,zoneFollows?[meta[WEATHER_SCENE_KEY]??null,meta[CONTEXT_CONFIG_KEY]??null,meta[CONTEXT_ACTIVE_KEY]??null]:null]);if(next!==seen){seen=next;schedule(hard);}});
  subscribeSceneGrid(()=>{grid.clear();schedule();});
  const preferencesChanged=()=>{const next=preferenceKey();if(next!==preferencesSeen){preferencesSeen=next;recovery.reset();schedule();}};
  window.addEventListener("storage",e=>{if(e.key===LOCAL_FOG_RENDER_ISOLATION||e.key===null){signature="";recovery.reset();schedule();}if(e.key===null||e.key===STORAGE_KEYS.PREFERENCES||e.key===LOCAL_WEATHER_KEY)preferencesChanged();});
  watchMotion(preferencesChanged);schedule();
 });
}
