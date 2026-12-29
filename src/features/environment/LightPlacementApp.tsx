import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import {readGameSystem} from "../../core/preferences/roomGameSystem";
import {readPreferences} from "../../core/storage/preferences";
import {MODULE_IDS} from "../../core/constants/ids";
import {LIGHT_PICKER_ID,LIGHT_TOOL_ID,LIGHT_PLACE_MODE,writePlacementPreset,clearPlacementPreset,readPlacementPreset} from "./lightPlacementModel";
import {LightPresetCatalog} from "./LightPresetCatalog";
import type {GraphicPreset} from "./lightGraphicPresets";
import "./lightCatalog.css";
export default function LightPlacementApp(){
 const {t,language}=useI18n(),tr=(key:string)=>t("environment.lights."+key);
 const room=new URLSearchParams(window.location.search).get("room")??"";
 const [system,setSystem]=useState<string|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const valid=useRef(false),pending=useRef(false);
 useEffect(()=>{
  let active=true,off:(()=>void)|undefined;
  if(!OBR.isAvailable){setError("error");return;}
  OBR.onReady(()=>{
   if(!active)return;
   off=OBR.scene.onReadyChange(()=>{valid.current=false;setSystem(null);setError("error");});
   void (async()=>{try{
    if(!room||OBR.room.id!==room||await OBR.player.getRole()!=="GM"||!await OBR.scene.isReady()||!active||!readPreferences().moduleStates[MODULE_IDS.VISION]){if(active)setError("error");return;}
    const next=await readGameSystem();if(!active)return;valid.current=true;setSystem(next);
   }catch{if(active)setError("error");}})();
  });
  return ()=>{active=false;valid.current=false;off?.();};
 },[room]);
 const choose=async(key:GraphicPreset)=>{
  if(pending.current||!valid.current)return;pending.current=true;setBusy(true);setError("");
  const current=()=>valid.current&&OBR.room.id===room&&readPreferences().moduleStates[MODULE_IDS.VISION]===true;
  try{
   if(!current()||await OBR.player.getRole()!=="GM"||!await OBR.scene.isReady()||!current())throw Error("scope");
   if(await OBR.tool.getActiveToolMode()!==LIGHT_PLACE_MODE)await OBR.tool.activateTool(LIGHT_TOOL_ID);
   if(!current()||!writePlacementPreset(room,key))throw Error("preset");
   if(await OBR.tool.getActiveToolMode()!==LIGHT_PLACE_MODE)await OBR.tool.activateMode(LIGHT_TOOL_ID,LIGHT_PLACE_MODE);
   if(!current()||await OBR.tool.getActiveToolMode()!==LIGHT_PLACE_MODE||readPlacementPreset(room)!==key)throw Error("mode");
   await OBR.notification.show(tr("placementSelected")+" : "+tr(key),"INFO").catch(()=>undefined);
   await OBR.modal.close(LIGHT_PICKER_ID);
  }catch{if(readPlacementPreset(room)===key)clearPlacementPreset(room);setError("error");}
  finally{pending.current=false;setBusy(false);}
 };
 return <main className="tgm-light-picker"><header><div><h2>{tr("placementTitle")}</h2><p>{tr("placementHelp")}</p></div><button type="button" disabled={busy} onClick={()=>void OBR.modal.close(LIGHT_PICKER_ID)}>{tr("catalogClose")}</button></header>{system?<LightPresetCatalog system={system} language={language} tr={tr} busy={busy} onSelect={key=>void choose(key)}/>:!error?<p role="status">{t("modules.loading")}</p>:null}{error&&<p role="alert">{tr(error)}</p>}</main>;
}
