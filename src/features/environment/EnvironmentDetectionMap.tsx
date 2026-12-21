import {useEffect,useState} from "react";
import {useI18n} from "../../i18n";
import {removeDetectionMapSession,showDetectionMapMarkers,touchDetectionMapHeartbeat,releaseDetectionMapHeartbeat} from "./detectionMapService";
import type {DetectionContext} from "./detectionTransportModel";
import type {DetectionBrief} from "./creatureDetectionModel";
export function EnvironmentDetectionMap({context,brief}:{context:DetectionContext;brief:DetectionBrief}){
 const {t}=useI18n(),tr=(key:string)=>t("vision.transport."+key);
 const [enabled,setEnabled]=useState(false),[identified,setIdentified]=useState(false),[art,setArt]=useState(false),[status,setStatus]=useState("");
 const count=brief.markers.filter(m=>m.kind==="hidden").length,known=brief.markers.filter(m=>m.kind==="observed").length,artCount=brief.markers.filter(m=>m.kind==="observed"&&m.art).length;
 useEffect(()=>{
  if(!enabled&&!identified&&!art)return;
  let live=true;
  const session=crypto.randomUUID();
  let heartbeat:ReturnType<typeof setInterval>|undefined;
  const dispose=()=>{live=false;if(heartbeat!==undefined)clearInterval(heartbeat);releaseDetectionMapHeartbeat(context,session);void removeDetectionMapSession(context.room,session);};
  if(!touchDetectionMapHeartbeat(context,session)){setStatus("mapFailed");return;}
  heartbeat=setInterval(()=>{if(!touchDetectionMapHeartbeat(context,session)){dispose();setStatus("mapFailed");}},2000);
  window.addEventListener("pagehide",dispose);
  setStatus("mapLoading");
  void showDetectionMapMarkers(context,brief,session,()=>live,enabled,identified,art).then(n=>{if(live){setStatus(n===null?"mapFailed":"mapReady");if(n===null)dispose();}}).catch(()=>{if(live){setStatus("mapFailed");dispose();}});
  return()=>{window.removeEventListener("pagehide",dispose);dispose();};
 },[enabled,identified,art,context,brief]);
 if(!count&&!known)return null;
 return <div className="env-item">
  {count>0&&<label><input type="checkbox" checked={enabled} onChange={e=>{setStatus("");setEnabled(e.target.checked);}}/>{tr("mapToggle")}</label>}
  {known>0&&<label><input type="checkbox" checked={identified} onChange={e=>{setStatus("");setIdentified(e.target.checked);}}/>{tr("mapIdentified")}</label>}
  {artCount>0&&<><label><input type="checkbox" checked={art} onChange={e=>{setStatus("");setArt(e.target.checked);}}/>{tr("mapArt")}</label><small>{tr("mapArtHelp")}</small></>}
  <small>{tr("mapHelp")}</small>
  {(enabled||identified||art)&&status&&<p role="status">{tr(status)}</p>}
 </div>;
}
