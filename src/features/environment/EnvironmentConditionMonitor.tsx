import {useMemo,useState} from "react";
import {Eye,EyeOff,Timer,AlertTriangle} from "lucide-react";
import {useI18n} from "../../i18n";
import {conditionVisionRows} from "./visionConditionSyncModel";
import type {VisionSystem} from "./environmentModel";
import type {SmokeReviewToken} from "./smokeHandoffModel";
export function EnvironmentConditionMonitor({tokens,system,onSelect}:{tokens:readonly SmokeReviewToken[];system:VisionSystem;onSelect:(id:string)=>void}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.conditionSync."+key);
 const [filter,setFilter]=useState<"affected"|"all">("affected"),[page,setPage]=useState(0);
 const rows=useMemo(()=>conditionVisionRows(tokens,system),[tokens,system]);
 const affected=rows.filter(row=>row.status!=="clear"||row.temporaryActive||row.ids.length>0);
 const list=filter==="affected"?affected:rows,maxPage=Math.max(0,Math.ceil(list.length/12)-1),index=Math.min(page,maxPage);
 return <div className="env-item env-condition-monitor">
  <p>{tr("help")}</p>
  <div className="env-summary-grid">
   <div><span><EyeOff size={15}/>{tr("blind")}</span><strong>{rows.filter(r=>r.status==="blind").length}</strong></div>
   <div><span><AlertTriangle size={15}/>{tr("dazzled")}</span><strong>{rows.filter(r=>r.status==="dazzled").length}</strong></div>
   <div><span><Timer size={15}/>{tr("temporary")}</span><strong>{rows.filter(r=>r.temporaryActive).length}</strong></div>
  </div>
  <div className="core-ws-actions"><button type="button" aria-pressed={filter==="affected"} onClick={()=>{setFilter("affected");setPage(0);}}>{tr("affected")} ({affected.length})</button><button type="button" aria-pressed={filter==="all"} onClick={()=>{setFilter("all");setPage(0);}}>{tr("all")} ({rows.length})</button></div>
  {!list.length&&<p>{tr("empty")}</p>}
  {list.slice(index*12,index*12+12).map(row=><button type="button" className="env-smoke-token" key={row.id} onClick={()=>onSelect(row.id)}>{row.status==="blind"?<EyeOff size={17}/>:row.status==="dazzled"?<AlertTriangle size={17}/>:<Eye size={17}/>}<span><strong>{row.name}{!row.visible?" (MJ)":""}</strong><small>{tr(row.status)} · {t("environment.sense."+row.sense)}{row.temporaryActive?" · "+tr("temporary"):""}</small>{row.ids.length>0&&<small>{row.ids.map(id=>t("environment.profiles.conditions."+id)).join(", ")}</small>}</span></button>)}
  {maxPage>0&&<div className="core-ws-actions"><button type="button" disabled={index===0} onClick={()=>setPage(index-1)}>{t("environment.smokeReview.previous")}</button><span>{index+1}/{maxPage+1}</span><button type="button" disabled={index===maxPage} onClick={()=>setPage(index+1)}>{t("environment.smokeReview.next")}</button></div>}
  <small>{tr("note")}</small>
 </div>;
}
