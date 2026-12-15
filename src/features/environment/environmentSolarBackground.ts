import OBR from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribePlayerChange,subscribeSceneMetadata,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {subscribeCalendarProjectUpdates} from "../calendar/vendor/storage/projectSync";
import {SOLAR_SCENE_KEY,parseSolar,deriveSolar,blendSolar,type SolarGrade} from "./solarModel";
import {LOCAL_WEATHER_KEY,qualityOf} from "./weatherSceneModel";
import {writeSolar} from "./solarSceneService";
import {ZONE_SCENE_KEY,parseZones} from "./zoneModel";
let initialized=false;
export function setupEnvironmentSolarBackground(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  let epoch=0,request=0,seen="",zoneSeen="",signature="",frame:SolarGrade|null=null,frameScope="";
  let timer:ReturnType<typeof setTimeout>|undefined,queue=Promise.resolve();
  let syncRequest=0,syncTimer:ReturnType<typeof setTimeout>|undefined,syncQueue=Promise.resolve();
  const render=()=>{
   const ticket=++request;if(timer!==undefined)clearTimeout(timer);
   timer=setTimeout(()=>{queue=queue.catch(()=>undefined).then(async()=>{
    const scene=epoch,room=OBR.room.id,scope=JSON.stringify([scene,room]);
    const current=()=>scene===epoch&&room===OBR.room.id&&ticket===request;
    if(!current()||!await OBR.scene.isReady()||!current())return;
    const metadata=await OBR.scene.getMetadata();if(!current())return;
    const state=parseSolar(metadata[SOLAR_SCENE_KEY]),zones=parseZones(metadata[ZONE_SCENE_KEY]);
    const enabled=readPreferences().moduleStates[MODULE_IDS.ENVIRONMENT]===true&&qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY))!=="off";
    const target=enabled&&state.mode!=="off"?(state.mode==="manual"?deriveSolar(state):state.grade??null):null;
    const next=JSON.stringify([scope,target,zones,enabled]);if(next===signature)return;
    const {reconcileSolar}=await import("./solarRenderer");if(!current())return;
    signature="";
    if(target&&frame&&frameScope===scope&&JSON.stringify(frame)!==JSON.stringify(target)){
     const start=frame;
     for(let i=1;i<=6;i++){
      if(!current())return;const intermediate=blendSolar(start,target,i/6);
      await reconcileSolar(intermediate,zones,enabled,current);
      if(scene===epoch&&room===OBR.room.id){frame=intermediate;frameScope=scope;}
      if(i<6)await new Promise<void>(resolve=>setTimeout(resolve,200));
     }
    }else{
     await reconcileSolar(target,zones,enabled,current);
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
  subscribeSceneReady(()=>{epoch++;seen="";zoneSeen="";signature="";frame=null;frameScope="";render();sync();});
  subscribeSceneMetadata(meta=>{const next=JSON.stringify(meta[SOLAR_SCENE_KEY]??null);const z=JSON.stringify(meta[ZONE_SCENE_KEY]??null);if(z!==zoneSeen){zoneSeen=z;render();}if(next!==seen){seen=next;render();sync();}});
  let role:string|undefined;
  subscribePlayerChange(player=>{if(player.role!==role){role=player.role;sync();}});
  subscribeCalendarProjectUpdates(message=>{if(message.storageKey==="tgm-calendar.project."+OBR.room.id)sync();});
  window.addEventListener("storage",event=>{if(event.key===null||event.key===STORAGE_KEYS.PREFERENCES||event.key===LOCAL_WEATHER_KEY){render();sync();}});
  render();sync();
 });
}
