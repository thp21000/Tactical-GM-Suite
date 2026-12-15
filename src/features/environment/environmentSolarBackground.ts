import OBR from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribePlayerChange,subscribeSceneMetadata,subscribeSceneReady,subscribeSceneItems} from "../../core/obr/sdkEvents";
import {subscribeCalendarProjectUpdates} from "../calendar/vendor/storage/projectSync";
import {SOLAR_SCENE_KEY,parseSolar,deriveSolar,blendSolar,type SolarGrade} from "./solarModel";
import {LOCAL_WEATHER_KEY,qualityOf} from "./weatherSceneModel";
import {writeSolar} from "./solarSceneService";
import {ZONE_SCENE_KEY,parseZones} from "./zoneModel";
import {LIGHT_SCENE_KEY,emptyLights,parseLights,type LightScene} from "./lightModel";
import {resolveSceneLights,lightingItemSignature} from "./lightSceneService";
import {FOG_COMPAT_KEY,parseFogCompatibility,protectFog} from "./fogCompatibilityModel";
import {readFogItems,readFogFilled,fogIndicators,localFogSignature} from "./fogCompatibilityService";
import {effectiveEnvironment,CONTEXT_CONFIG_KEY,CONTEXT_ACTIVE_KEY} from "./contextAmbienceModel";
import {createContextExpiry} from "./contextAmbienceService";
let initialized=false;
export function setupEnvironmentSolarBackground(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  let epoch=0,request=0,seen="",zoneSeen="",lightSeen="",itemSeen="",localSeen="",fogSeen="",signature="",frame:SolarGrade|null=null,frameScope="";
  let lightState:LightScene=emptyLights();
  let timer:ReturnType<typeof setTimeout>|undefined,queue=Promise.resolve();
  let syncRequest=0,syncTimer:ReturnType<typeof setTimeout>|undefined,syncQueue=Promise.resolve();
  const render=()=>{
   const ticket=++request;if(timer!==undefined)clearTimeout(timer);
   timer=setTimeout(()=>{queue=queue.catch(()=>undefined).then(async()=>{
    const scene=epoch,room=OBR.room.id,scope=JSON.stringify([scene,room]);
    const current=()=>scene===epoch&&room===OBR.room.id&&ticket===request;
    if(!current()||!await OBR.scene.isReady()||!current())return;
    const metadata=await OBR.scene.getMetadata();if(!current())return;
    expiry.update(metadata);
    const state=effectiveEnvironment(metadata).solar,zones=parseZones(metadata[ZONE_SCENE_KEY]);
    lightState=parseLights(metadata[LIGHT_SCENE_KEY]);
    const requested=readPreferences().moduleStates[MODULE_IDS.ENVIRONMENT]===true&&qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY))!=="off";
    const [shared,local,filled]=requested?await Promise.all([OBR.scene.items.getItems().catch(()=>null),readFogItems(),readFogFilled()]):[null,null,null];
    const items=shared??[];if(!current())return;
    const signals=fogIndicators(items,shared===null?null:local,filled),protectedMode=protectFog(parseFogCompatibility(metadata[FOG_COMPAT_KEY]),signals);
    const enabled=requested&&signals.known;
    if(local!==null)localSeen=localFogSignature(local);
    const target=enabled&&state.mode!=="off"?(state.mode==="manual"?deriveSolar(state):state.grade??null):null;
    let lights:ReturnType<typeof resolveSceneLights>["sources"]=[];
    if(enabled&&lightState.lights.some(l=>l.enabled)){
     const [dpi,scale]=await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);if(!current())return;
     itemSeen=lightingItemSignature(items,lightState);lights=resolveSceneLights(lightState,items,dpi,scale.raw,local).sources;
    }
    const next=JSON.stringify([scope,target,zones,enabled,protectedMode,lights]);if(next===signature)return;
    const {reconcileSolar}=await import("./solarRenderer");if(!current())return;
    signature="";
    if(enabled&&target&&frame&&frameScope===scope&&JSON.stringify(frame)!==JSON.stringify(target)){
     const start=frame;
     for(let i=1;i<=6;i++){
      if(!current())return;const intermediate=blendSolar(start,target,i/6);
      await reconcileSolar(intermediate,zones,lights,enabled,current,protectedMode);
      if(scene===epoch&&room===OBR.room.id){frame=intermediate;frameScope=scope;}
      if(i<6)await new Promise<void>(resolve=>setTimeout(resolve,200));
     }
    }else{
     await reconcileSolar(target,zones,lights,enabled,current,protectedMode);
     if(scene===epoch&&room===OBR.room.id){frame=target;frameScope=scope;}
    }
    if(current())signature=next;
   }).catch(error=>{signature="";console.warn("[TGM solar render]",error);});},100);
  };
  const sync=()=>{
   const ticket=++syncRequest;if(syncTimer!==undefined)clearTimeout(syncTimer);
   syncTimer=setTimeout(()=>{syncQueue=syncQueue.catch(()=>undefined).then(async()=>{
    const scene=epoch,room=OBR.room.id;
    const current=()=>{const p=readPreferences().moduleStates;return scene===epoch&&room===OBR.room.id&&ticket===syncRequest&&p[MODULE_IDS.ENVIRONMENT]===true&&p[MODULE_IDS.CALENDAR]===true;};
    if(!current()||!await OBR.scene.isReady()||!current())return;
    const [role,self]=await Promise.all([OBR.player.getRole(),OBR.player.getId()]);
    if(!current()||role!=="GM")return;
    const meta=await OBR.scene.getMetadata();if(!current())return;
    const state=parseSolar(meta[SOLAR_SCENE_KEY]);if(state.mode!=="auto"||state.owner!==self)return;
    const {readCalendarClimate}=await import("./calendarBridge");if(!current())return;
    const preview=await readCalendarClimate(readPreferences().language);if(!preview||!current())return;
    const climate=preview.climate;
    // Keep options from the latest scene config, not the earlier read.
    await writeSolar(current,old=>{
     if(old.mode!=="auto"||old.owner!==self)return null;
     return {...old,grade:deriveSolar(old,climate)};
    });
   }).catch(error=>console.warn("[TGM solar sync]",error));},450);
  };
  const expiry=createContextExpiry(render);let contextSeen="";
  subscribeSceneReady(()=>{expiry.clear();contextSeen="";epoch++;seen="";zoneSeen="";lightSeen="";itemSeen="";localSeen="";fogSeen="";lightState=emptyLights();signature="";frame=null;frameScope="";render();sync();});
  subscribeSceneMetadata(meta=>{const context=JSON.stringify([meta[CONTEXT_CONFIG_KEY],meta[CONTEXT_ACTIVE_KEY]]);if(context!==contextSeen){contextSeen=context;render();}const next=JSON.stringify(meta[SOLAR_SCENE_KEY]??null);const z=JSON.stringify(meta[ZONE_SCENE_KEY]??null);const f=parseFogCompatibility(meta[FOG_COMPAT_KEY]);if(f!==fogSeen){fogSeen=f;render();}const l=JSON.stringify(meta[LIGHT_SCENE_KEY]??null);if(l!==lightSeen){lightSeen=l;lightState=parseLights(meta[LIGHT_SCENE_KEY]);render();}if(z!==zoneSeen){zoneSeen=z;render();}if(next!==seen){seen=next;render();sync();}});
  let sharedFogSeen="";
  subscribeSceneItems(items=>{const f=localFogSignature(items),next=lightingItemSignature(items,lightState);if(f!==sharedFogSeen||next!==itemSeen){sharedFogSeen=f;itemSeen=next;render();}});
  OBR.scene.local.onChange(items=>{const next=localFogSignature(items);if(next!==localSeen){localSeen=next;render();}});
  OBR.scene.fog.onChange(()=>render());
  OBR.scene.grid.onChange(()=>{if(lightState.lights.length)render();});
  let role:string|undefined;
  subscribePlayerChange(player=>{if(player.role!==role){role=player.role;render();sync();}});
  subscribeCalendarProjectUpdates(message=>{if(message.storageKey==="tgm-calendar.project."+OBR.room.id)sync();});
  window.addEventListener("storage",event=>{if(event.key===null||event.key===STORAGE_KEYS.PREFERENCES||event.key===LOCAL_WEATHER_KEY){render();sync();}});
  render();sync();
 });
}
