import {useEffect,useState} from "react";
import {useI18n} from "../../i18n";
import {removeDetectionMapSession,showDetectionMapMarkers} from "./detectionMapService";
import type {DetectionContext} from "./detectionTransportModel";
import type {DetectionBrief} from "./creatureDetectionModel";
export function EnvironmentDetectionMap({context,brief}:{context:DetectionContext;brief:DetectionBrief}){
 const {t}=useI18n(),tr=(key:string)=>t("vision.transport."+key);
 const [enabled,setEnabled]=useState(false),[identified,setIdentified]=useState(false),[status,setStatus]=useState("");
 const count=brief.markers.filter(m=>m.kind==="hidden").length,known=brief.markers.filter(m=>m.kind==="observed").length;
 useEffect(()=>{
  if(!enabled&&!identified)return;
  let live=true;
  const session=crypto.randomUUID();
  const dispose=()=>{live=false;void removeDetectionMapSession(context.room,session);};
  window.addEventListener("pagehide",dispose);
  setStatus("mapLoading");
  void showDetectionMapMarkers(context,brief,session,()=>live,enabled,identified).then(n=>{if(live)setStatus(n===null?"mapFailed":"mapReady");}).catch(()=>{if(live)setStatus("mapFailed");});
  return()=>{window.removeEventListener("pagehide",dispose);dispose();};
 },[enabled,identified,context,brief]);
 if(!count&&!known)return null;
 return <div className="env-item">
  {count>0&&<label><input type="checkbox" checked={enabled} onChange={e=>{setStatus("");setEnabled(e.target.checked);}}/>{tr("mapToggle")}</label>}
  {known>0&&<label><input type="checkbox" checked={identified} onChange={e=>{setStatus("");setIdentified(e.target.checked);}}/>{tr("mapIdentified")}</label>}
  <small>{tr("mapHelp")}</small>
  {(enabled||identified)&&status&&<p role="status">{tr(status)}</p>}
 </div>;
}
