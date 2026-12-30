import {LOCAL_NATIVE_LIGHT_CONTROLS,readNativeLightControls} from "./lightNativeControlModel";
import {createNativeLightControls} from "./lightNativeControl";
import {createLightSwitchMap} from "./lightSwitchMap";
import {createLightHandleTool} from "./lightHandleTool";
import OBR from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribePlayerChange,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {translate} from "../../i18n/translate";
import {readGameSystem} from "../../core/preferences/roomGameSystem";
import {LIGHT_TOOL_ID,LIGHT_PLACE_MODE,readPlacementPreset,clearPlacementPreset,placedLight} from "./lightPlacementModel";
import {openLightPlacementCatalog} from "./lightPlacementDialog";
import {newLightId} from "./lightStorageModel";
import {appendLight,MAX_LIGHTS} from "./lightModel";
import {writeLights} from "./lightSceneService";
const TOOL=LIGHT_TOOL_ID,MODE=LIGHT_PLACE_MODE,SWITCH=TOOL+"/switch";
let initialized=false;
export function setupEnvironmentLightTool(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  let epoch=0,role:string|undefined,signature="",queue=Promise.resolve();
  const enabled=()=>readPreferences().moduleStates[MODULE_IDS.VISION]===true&&role==="GM";
  const tr=(key:string)=>translate(readPreferences().language,"environment.lights."+key);
  const notify=(key:string,variant:"INFO"|"ERROR"|"SUCCESS"="INFO")=>void OBR.notification.show(tr(key),variant).catch(()=>undefined);
  const enqueue=(work:()=>Promise<void>)=>{queue=queue.catch(()=>undefined).then(work).catch(error=>console.warn("[TGM lights tool]",error));};
  const switches=createLightSwitchMap(enabled,notify),nativeControls=createNativeLightControls(()=>enabled()&&readNativeLightControls(),notify);
  const handles=createLightHandleTool({tool:TOOL,valid:enabled,scope:()=>{const scene=epoch,room=OBR.room.id;return ()=>enabled()&&scene===epoch&&room===OBR.room.id;},cleanupScope:()=>{const scene=epoch,room=OBR.room.id;return ()=>scene===epoch&&room===OBR.room.id;},notify});
  const remove=async()=>{clearPlacementPreset(OBR.room.id);await handles.remove();await OBR.tool.removeMode(MODE).catch(()=>undefined);await OBR.tool.removeMode(SWITCH).catch(()=>undefined);await OBR.tool.remove(TOOL).catch(()=>undefined);};
  const refresh=()=>{
   enqueue(async()=>{
    const wanted=enabled()?readPreferences().language:"off";if(wanted===signature)return;
    await remove();signature="";
    if(wanted==="off"){signature=wanted;return;}
    const icon=new URL("environment-light.svg",window.location.href).href;
    try{
     await OBR.tool.create({id:TOOL,icons:[{icon,label:tr("tool"),filter:{roles:["GM"]}}],disabled:{roles:["PLAYER"]},defaultMode:SWITCH});
     await OBR.tool.createMode({id:SWITCH,icons:[{icon,label:tr("switchMode"),filter:{roles:["GM"]}}],cursors:[{cursor:"default"}],preventDrag:{roles:["GM"]},onActivate(){notify("switchHelp");},onToolClick(_,event){if(!enabled()||!switches.hit(event.pointerPosition))return true;void switches.toggle(event.pointerPosition).catch(()=>notify("error","ERROR"));return false;}});
     await OBR.tool.createMode({id:MODE,icons:[{icon:new URL("environment-light-place.svg",window.location.href).href,label:tr("placeMode"),filter:{activeTools:[TOOL],roles:["GM"]}}],cursors:[{cursor:"crosshair"}],
      onActivate(){if(enabled()){const preset=readPlacementPreset(OBR.room.id);if(preset)notify("placementSelected");else void openLightPlacementCatalog(OBR.room.id).catch(()=>notify("error","ERROR"));}},
      onDeactivate(){clearPlacementPreset(OBR.room.id);},
      onToolClick(_,event){
       if(!enabled())return false;
       const room=OBR.room.id,scene=epoch,point={...event.pointerPosition},preset=readPlacementPreset(room);
       if(!preset){void openLightPlacementCatalog(room).catch(()=>notify("error","ERROR"));return false;}
       const current=()=>enabled()&&epoch===scene&&OBR.room.id===room;
       enqueue(async()=>{
        try{const system=await readGameSystem();if(!current())return;const language=readPreferences().language;const next=await writeLights(current,old=>{if(old.lights.length>=MAX_LIGHTS)throw Error("lightCountLimit");return appendLight(old,placedLight(preset,newLightId(),tr(preset)+" "+(old.lights.length+1),point,system,language));});if(current())notify(next?"saved":"error",next?"SUCCESS":"ERROR");}
        catch(error){console.warn("[TGM light placement]",error);if(current())notify(error instanceof Error&&error.message==="lightQuota"?"fxQuota":error instanceof Error&&error.message==="lightCountLimit"?"lightCountLimit":"error","ERROR");}
       });
       return false;
      }
     });
     await handles.register(new URL("environment-light-edit.svg",window.location.href).href,tr("mapEdit"));
     signature=wanted;
    }catch(error){await remove();throw error;}
   });
  };
  subscribeSceneReady(()=>{epoch++;clearPlacementPreset(OBR.room.id);handles.stop();});
  subscribePlayerChange(player=>{if(role!==player.role){role=player.role;epoch++;handles.stop();switches.refresh(true);nativeControls.refresh(true);refresh();}});
  void OBR.player.getRole().then(next=>{if(role===undefined){role=next;switches.refresh(true);nativeControls.refresh(true);refresh();}}).catch(console.warn);
  window.addEventListener("storage",event=>{if(event.key===LOCAL_NATIVE_LIGHT_CONTROLS){nativeControls.refresh(true);return;}if(event.key===null||event.key===STORAGE_KEYS.PREFERENCES){switches.refresh(true);nativeControls.refresh(true);refresh();}});
  refresh();
 });
}
