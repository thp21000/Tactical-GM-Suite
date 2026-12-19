import {subscribePlayerChange} from "../../core/obr/sdkEvents";
import OBR from "@owlbear-rodeo/sdk";
import {readPreferences} from "../../core/storage/preferences";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {translate} from "../../i18n/translate";
import {getStorageScope} from "./vendor/obr/roomScope";
import {getViewerRole} from "./vendor/obr/playerRole";
import {loadCalendarProject,saveCalendarProject} from "./vendor/storage/calendarStorage";
import {subscribeCalendarProjectUpdates} from "./vendor/storage/projectSync";
import {publishIntegratedCalendar,setupGmPublicResponder} from "./vendor/obr/publicSync";
import {setupPopupNotificationListener,clearLegacyPlayerPopup} from "./vendor/obr/popupNotifications";
import {subscribeToObrSceneChange} from "./vendor/obr/sceneInfo";
import {getSceneWeatherState,setSceneWeatherState} from "./vendor/obr/sceneWeatherMetadata";
import {applySceneWeatherProfile,disableSceneWeatherForScene,hasActiveSceneWeatherOverride} from "./vendor/calendar/sceneWeather";
import {toAbsoluteMinutes} from "./vendor/calendar/weatherEventsLogic";
import {sanitizeCalendarProject} from "./vendor/importExport/calendarImportExport";

import {startCalendarAutoClock} from "./calendarAutoClockBackground";
const TOOL="tgm-calendar/scene-weather-tool",ACTION="tgm-calendar/scene-weather-action";
const MODAL="tgm-calendar/scene-weather-modal",CONFIRM="tgm-calendar/scene-weather-confirm-modal";
let initialized=false;
const tr=(key:string)=>translate(readPreferences().language,"calendarAddon."+key);
const url=(view:string)=>{const u=new URL("index.html",window.location.href);u.searchParams.set("view","calendar-"+view);return u.href;};
const report=(error:unknown)=>console.warn("[TGM Calendar background]",error);
export function setupCalendarBackground(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  startCalendarAutoClock();
  let timer:ReturnType<typeof setTimeout>|undefined,running=false,dirty=false,weatherDirty=false,allowPrompt=false;
  let scopeKey:string|undefined,role:string|undefined,stopPopup:(()=>void)|undefined,stopResponder:(()=>void)|undefined,lastPrompt:string|undefined,lastPublishedRaw:string|undefined,lastLanguage:string|undefined;
  const enabled=()=>readPreferences().moduleStates[MODULE_IDS.CALENDAR]===true;
  const schedule=(weather=false,prompt=false)=>{
   dirty=true;weatherDirty||=weather;allowPrompt||=prompt;
   if(running)return;
   if(timer)clearTimeout(timer);
   timer=setTimeout(()=>{timer=undefined;void flush();},400);
  };
  const flush=async()=>{
   if(running||!dirty)return;
   running=true;dirty=false;
   const checkWeather=weatherDirty,prompt=allowPrompt;weatherDirty=false;allowPrompt=false;
   try{
    if(await getViewerRole()!=="gm")return;
    const scope=await getStorageScope();scopeKey=scope.storageKey;
    // Do not publish a blank calendar from a different GM's browser or after
    // invalid local data. Only a deliberate initialization/import may create it.
    let raw=localStorage.getItem(scopeKey);
    if(!raw||!sanitizeCalendarProject(JSON.parse(raw)).ok)return;
    let project=loadCalendarProject(scopeKey);
    const language=readPreferences().language==="en"?"en":"fr";
    if(checkWeather&&await OBR.scene.isReady()){
      const state=await getSceneWeatherState();
      const profile=(project.sceneWeatherProfiles??[]).find(p=>p.id===state?.profileId&&p.enabled);
      const now=toAbsoluteMinutes(project.currentTime),sceneId="current-obr-scene";
      let next=project;
      if(!profile||!state?.isActive){
        next=disableSceneWeatherForScene(project);
        if(!profile)lastPrompt=undefined;
      }else if(!hasActiveSceneWeatherOverride(project,profile.id,now,sceneId)){
        next=applySceneWeatherProfile(project,profile,{sceneId});
      }
      if(JSON.stringify(next)!==JSON.stringify(project)){
        if(localStorage.getItem(scopeKey)!==raw){schedule(true,prompt);return;}
        const result=saveCalendarProject(next,scopeKey);if(!result.ok)throw Error(result.error);
        project=next;raw=localStorage.getItem(scopeKey);
      }
      if(enabled()&&prompt&&profile&&state&&!state.isActive&&lastPrompt!==profile.id){
        lastPrompt=profile.id;
        await setSceneWeatherState({...state,lastPromptedAtMinutes:now});
        if(enabled())await OBR.modal.open({id:CONFIRM,url:url("scene-weather-confirm"),width:520,height:320});
      }
    }
    if(raw!==lastPublishedRaw||language!==lastLanguage){
      await publishIntegratedCalendar({...project,locale:language});
      lastPublishedRaw=raw??undefined;lastLanguage=language;
    }
   }catch(error){report(error);}
   finally{running=false;if(dirty)schedule();}
  };
  let toolQueue=Promise.resolve(),toolSignature:string|undefined;
  const removeTool=async()=>{
   await OBR.tool.removeAction(ACTION).catch(()=>undefined);
   await OBR.tool.remove(TOOL).catch(()=>undefined);
  };
  const register=async()=>{
   const icon=new URL("calendar-scene-weather.svg",window.location.href).href;
   await OBR.tool.create({id:TOOL,icons:[{icon,label:tr("sceneWeather.title"),filter:{roles:["GM"]}}],onClick:()=>enabled()});
   if(!enabled())return;
   await OBR.tool.createAction({id:ACTION,icons:[{icon,label:tr("sceneWeather.title"),filter:{activeTools:[TOOL],roles:["GM"]}}],onClick:async()=>{if(enabled()&&await getViewerRole()==="gm"&&enabled())await OBR.modal.open({id:MODAL,url:url("scene-weather"),width:520,height:620});}});
  };
  const refreshPopup=()=>{
   const wanted=enabled()&&role==="PLAYER";
   if(wanted&&!stopPopup)stopPopup=setupPopupNotificationListener("player");
   else if(!wanted&&stopPopup){stopPopup();stopPopup=undefined;}
  };
  const updateRole=(next:string)=>{
   if(next===role)return;role=next;lastPublishedRaw=undefined;
   refreshPopup();
   stopResponder?.();stopResponder=undefined;
   if(next==="GM"){stopResponder=setupGmPublicResponder();void clearLegacyPlayerPopup().catch(report);schedule(true,true);}
  };
  const refreshTool=()=>{
   toolQueue=toolQueue.catch(()=>undefined).then(async()=>{
    const signature=enabled()?readPreferences().language:"disabled";
    if(signature===toolSignature)return;
    await removeTool();
    if(enabled()){
     try{await register();}catch(error){await removeTool();throw error;}
    }
    toolSignature=signature;
   }).catch(error=>{toolSignature=undefined;report(error);});
  };
  refreshTool();
  let observedRole=false;
  subscribePlayerChange(player=>{observedRole=true;updateRole(player.role);});
  void OBR.player.getRole().then(next=>{if(!observedRole)updateRole(next);}).catch(report);
  subscribeCalendarProjectUpdates(message=>{if(!scopeKey||message.storageKey===scopeKey)schedule();});
  subscribeToObrSceneChange(reason=>{if(reason==="ready")lastPrompt=undefined;schedule(true,reason==="ready");});
  window.addEventListener("storage",event=>{
   if(event.key===STORAGE_KEYS.PREFERENCES||event.key===null){refreshTool();refreshPopup();schedule();}
  });
 });
}
