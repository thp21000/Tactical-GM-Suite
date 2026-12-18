import {renderTelemetry} from "./renderTelemetry";
import {watchRenderRefresh,reducedMotion,watchMotion} from "./environmentLocalSafety";
import {createRenderRecovery,createRenderInputCache} from "./environmentRenderQueue";
import {startEventScheduleBackground} from "./eventScheduleBackground";
import {isPaused,renderPolicy} from "./environmentSafetyModel";
import OBR,{type Metadata} from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribeSceneMetadata,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {LOCAL_WEATHER_KEY,WEATHER_SCENE_KEY,qualityOf} from "./weatherSceneModel";
import {ZONE_SCENE_KEY,parseZones,emptyZones} from "./zoneModel";
import {fxZoneKey} from "./environmentRenderInputs";
import {effectiveEnvironment,CONTEXT_CONFIG_KEY,CONTEXT_ACTIVE_KEY} from "./contextAmbienceModel";
import {createContextExpiry} from "./contextAmbienceService";
import {weatherDrivenZones} from "./fluidWeatherModel";
import {FX_EVENT_KEY,parseEvent,eventPlayback,futureEventDelay,nextFxEventDelay} from "./environmentFxModel";
let initialized=false;
export function setupEnvironmentFxBackground(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  startEventScheduleBackground();
  let epoch=0,revision=0,seen="",signature="",running=false,dirty=false;
  let zoneSeen:string|undefined,zoneFollows=false;
  const metadata=createRenderInputCache<Metadata>(),grid=createRenderInputCache<number>();
  let cacheRoom=OBR.room.id;
  const clearInputs=()=>{metadata.clear();grid.clear();};
  const preferenceKey=()=>JSON.stringify([readPreferences().moduleStates[MODULE_IDS.ENVIRONMENT]===true,qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY)),reducedMotion()]);
  let preferencesSeen=preferenceKey();
  let timer:ReturnType<typeof setTimeout>|undefined,tick:ReturnType<typeof setTimeout>|undefined;
  const schedule=()=>{
   revision++;dirty=true;if(tick!==undefined){clearTimeout(tick);tick=undefined;}
   if(running||timer!==undefined)return;
   timer=setTimeout(()=>{timer=undefined;void flush();},80);
  };
  const flush=async()=>{
   if(running||!dirty)return;dirty=false;running=true;renderTelemetry.increment("fx","runs");
   const scene=epoch,room=OBR.room.id,request=revision,current=()=>scene===epoch&&room===OBR.room.id&&request===revision;
   try{
    if(cacheRoom!==room){clearInputs();cacheRoom=room;signature="";}
    if(metadata.peek()===undefined||grid.peek()===undefined){
     if(!await OBR.scene.isReady()||!current())return;
    }
    const [meta,rawDpi]=await Promise.all([metadata.read(()=>OBR.scene.getMetadata(),current),grid.read(()=>OBR.scene.grid.getDpi(),current)]);
    if(!current()||meta===undefined||rawDpi===undefined)return;
    const quality=renderPolicy(readPreferences().moduleStates[MODULE_IDS.ENVIRONMENT]===true?qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY)):"off",isPaused(meta),false).fx;
    const reduced=reducedMotion();
    const now=Date.now();
    const baseZones=parseZones(meta[ZONE_SCENE_KEY]),event=parseEvent(meta[FX_EVENT_KEY]);
    const follows=baseZones.zones.some(z=>z.enabled&&z.fx?.weatherResponse);
    const zones=follows?weatherDrivenZones(baseZones,effectiveEnvironment(meta,now).weather):baseZones;
    if(follows&&quality!=="off")expiry.update(meta);else expiry.clear();
    const phase=eventPlayback(event,now),active=quality!=="off"&&!reduced&&phase.active?phase.event:null;
    const dpi=Number.isFinite(rawDpi)&&rawDpi>0?rawDpi:150;
    const eventZone=active?.zoneId?zones.zones.find(z=>z.id===active.zoneId&&z.enabled):undefined;
    const next=JSON.stringify([scene,room,fxZoneKey(zones),active,eventZone?[eventZone.shape,eventZone.operations??[],eventZone.feather]:null,active?phase.alpha:0,quality,dpi,reduced]);
    if(next!==signature){
     const {reconcileFx}=await import("./environmentFxRenderer");if(!current())return;
     signature="";
     await reconcileFx(zones,active,phase.alpha,quality,dpi,reduced,current);
     if(!current())return;signature=next;recovery.reset();
    }else{renderTelemetry.increment("fx","skipped");}
    const future=quality!=="off"&&!reduced?futureEventDelay(event,now):0;
    if(active||future){
     const after=Date.now();
     tick=setTimeout(()=>{tick=undefined;if(current())schedule();},active?nextFxEventDelay(active,after):Math.max(1,event!.start-after));
    }
   }catch(error){
    renderTelemetry.increment("fx","errors");signature="";clearInputs();console.warn("[TGM environmental effects]",error);
    // Best-effort cleanup: do not leave a previously rendered temporary effect indefinitely.
    if(current())try{if(await OBR.scene.isReady()&&current()){const {reconcileFx}=await import("./environmentFxRenderer");if(current())await reconcileFx(emptyZones(),null,0,"off",150,true,current);}}catch(cleanupError){console.warn("[TGM environmental effects cleanup]",cleanupError);}
    if(current())recovery.fail();
   }
   finally{running=false;if(dirty){if(timer!==undefined)clearTimeout(timer);timer=setTimeout(()=>{timer=undefined;void flush();},80);}}
  };
  const recovery=createRenderRecovery(()=>{renderTelemetry.increment("fx","retries");clearInputs();schedule();});
  watchRenderRefresh(()=>{renderTelemetry.increment("fx","refreshes");recovery.reset();signature="";clearInputs();schedule();});
  const expiry=createContextExpiry(()=>schedule());
  subscribeSceneReady(()=>{recovery.reset();expiry.clear();epoch++;seen="";signature="";zoneSeen=undefined;zoneFollows=false;clearInputs();cacheRoom=OBR.room.id;schedule();});
  subscribeSceneMetadata(meta=>{if(cacheRoom!==OBR.room.id){clearInputs();cacheRoom=OBR.room.id;seen="";signature="";zoneSeen=undefined;}metadata.replace(meta);const zoneKey=JSON.stringify(meta[ZONE_SCENE_KEY]??null);
   if(zoneKey!==zoneSeen){zoneSeen=zoneKey;zoneFollows=parseZones(meta[ZONE_SCENE_KEY]).zones.some(z=>z.enabled&&z.fx?.weatherResponse);}
   const next=JSON.stringify([zoneKey,meta[FX_EVENT_KEY]??null,isPaused(meta),zoneFollows?[meta[WEATHER_SCENE_KEY]??null,meta[CONTEXT_CONFIG_KEY]??null,meta[CONTEXT_ACTIVE_KEY]??null]:null]);if(next!==seen){seen=next;schedule();}});
  OBR.scene.grid.onChange(()=>{grid.clear();schedule();});
  const preferencesChanged=()=>{const next=preferenceKey();if(next!==preferencesSeen){preferencesSeen=next;recovery.reset();schedule();}};
  window.addEventListener("storage",e=>{if(e.key===null||e.key===STORAGE_KEYS.PREFERENCES||e.key===LOCAL_WEATHER_KEY)preferencesChanged();});
  watchMotion(preferencesChanged);schedule();
 });
}
