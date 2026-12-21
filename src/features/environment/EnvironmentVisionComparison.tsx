import {readDetection,type DetectionRecord} from "./creatureDetectionModel";
import {useMemo,useState} from "react";
import {Eye,EyeOff,AlertTriangle,HelpCircle} from "lucide-react";
import {useI18n} from "../../i18n";
import type {VisionSystem} from "./environmentModel";
import {compareTargetVision,type ComparisonScene,type ComparisonObserver,type ComparisonTarget} from "./visionComparisonModel";
export function EnvironmentVisionComparison({system,scene,target,observers,detection=[]}:{system:VisionSystem;scene:ComparisonScene;target:ComparisonTarget;observers:readonly ComparisonObserver[];detection?:readonly DetectionRecord[]}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.comparison."+key);
 const [open,setOpen]=useState(false);
 const result=useMemo(()=>open?compareTargetVision(system,scene,target,observers):null,[open,system,scene,target,observers]);
 return <section className="env-item env-vision-comparison">
  <label><input type="checkbox" checked={open} onChange={e=>setOpen(e.target.checked)}/> {tr("title")}</label>
  {result&&<>
   <small>{tr("help")}</small>
   <div className="env-summary-grid">
    {(["clear","impaired","blocked","unknown"] as const).map(key=><div key={key}><span>{tr(key)}</span><strong>{result.rows.filter(r=>key==="unknown"?!r.diagnosis.result:key==="impaired"?r.diagnosis.result?.visibility==="concealed"||r.diagnosis.result?.visibility==="obscured":r.diagnosis.result?.visibility===key).length}</strong></div>)}
   </div>
   <small>{tr("count")} : {result.rows.length}/{result.total}</small>
   {!result.rows.length&&<p>{tr("empty")}</p>}
   {result.rows.map(row=>{
    const confirmed=readDetection(detection,row.id,target.id),prefix="vision.detection."+(system==="PF2E"?"pf.":"general.");
    const v=row.diagnosis.result?.visibility,Icon=!v?HelpCircle:v==="blocked"?EyeOff:v==="clear"?Eye:AlertTriangle;
    return <div key={row.id} className="env-comparison-row" data-visibility={v??"unknown"}><Icon size={18}/><div><strong>{row.name}</strong><small>{t("environment.sense."+row.sense)} · {v?t("environment.result."+v):tr("unknown")}{row.diagnosis.result?" · "+t("environment."+row.diagnosis.result.render):""}</small><small>{tr("reason."+row.reason)}</small><small>{t("vision.detection.confirmed")} : {confirmed?t(prefix+confirmed):t("vision.detection.unassessed")} · {t("vision.detection.potential")} : {row.detection.potential==="unknown"?t("vision.detection.unknown"):t(prefix+row.detection.potential)}</small></div></div>;
   })}
  </>}
 </section>;
}
