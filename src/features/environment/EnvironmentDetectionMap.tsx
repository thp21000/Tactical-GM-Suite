import {useEffect,useState} from "react";
import {useI18n} from "../../i18n";
import {removeDetectionMapSession,showDetectionMapMarkers} from "./detectionMapService";
import type {DetectionContext} from "./detectionTransportModel";
import type {DetectionBrief} from "./creatureDetectionModel";
export function EnvironmentDetectionMap({context,brief}:{context:DetectionContext;brief:DetectionBrief}){
 const {t}=useI18n(),tr=(key:string)=>t("vision.transport."+key);
 const [enabled,setEnabled]=useState(false),[status,setStatus]=useState("");
 const count=brief.markers.filter(m=>m.kind==="hidden").length;
 useEffect(()=>{
  if(!enabled)return;
  let live=true;
  const session=crypto.randomUUID();
  const dispose=()=>{live=false;void removeDetectionMapSession(context.room,session);};
  window.addEventListener("pagehide",dispose);
  setStatus("mapLoading");
  void showDetectionMapMarkers(context,brief,session,()=>live).then(n=>{if(live)setStatus(n===null?"mapFailed":"mapReady");}).catch(()=>{if(live)setStatus("mapFailed");});
  return()=>{window.removeEventListener("pagehide",dispose);dispose();};
 },[enabled,context,brief]);
 if(!count)return null;
 return <div className="env-item">
  <label><input type="checkbox" checked={enabled} onChange={e=>{setStatus("");setEnabled(e.target.checked);}}/>{tr("mapToggle")}</label>
  <small>{tr("mapHelp")}</small>
  {enabled&&status&&<p role="status">{tr(status)}</p>}
 </div>;
}
