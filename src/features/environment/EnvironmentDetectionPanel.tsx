import {Eye,EyeOff,HelpCircle,MapPin} from "lucide-react";
import {useI18n} from "../../i18n";
import type {VisionSystem} from "./environmentModel";
import type {VisionDiagnosis} from "./visionProfileModel";
import type {VisionConditionRef} from "./visionConditionModel";
import {assessCreatureDetection,DETECTION_STATES,type DetectionState} from "./creatureDetectionModel";
export function EnvironmentDetectionPanel({system,diagnosis,observerName,targetName,targetVisible,targetHidden,targetConditions,confirmed,onChange,disabled=false}:{system:VisionSystem;diagnosis:VisionDiagnosis;observerName:string;targetName:string;targetVisible:boolean;targetHidden?:boolean;targetConditions:readonly VisionConditionRef[];confirmed?:DetectionState;disabled?:boolean;onChange:(state:DetectionState|undefined)=>void}){
 const {t}=useI18n(),tr=(key:string)=>t("vision.detection."+key),label=(state:string)=>tr((system==="PF2E"?"pf.":"general.")+state);
 const a=assessCreatureDetection({system,diagnosis,targetVisible,targetHidden,targetConditions});
 const icons={observed:Eye,hidden:MapPin,undetected:HelpCircle,unnoticed:EyeOff};
 return <section className="env-item">
  <strong>{tr("title")}</strong><p>{observerName} → {targetName}</p>
  <p>{tr("potential")} : <strong>{a.potential==="unknown"?tr("unknown"):label(a.potential)}</strong></p>
  {a.targetHidden&&<small>{tr("hiddenTarget")}</small>}
  {a.relative&&<small>{tr("relative")}</small>}
  {a.senses.length>0&&<small>{tr("candidateSenses")} : {a.senses.map(s=>s.name??t("vision.special.kind."+s.kind)).join(", ")}</small>}
  <p>{tr("confirmed")} : <strong>{confirmed?label(confirmed):tr("unassessed")}</strong></p>
  <div className="env-preset-grid" role="group" aria-label={tr("confirmed")}>{DETECTION_STATES.map(state=>{const Icon=icons[state];return <button key={state} type="button" aria-pressed={confirmed===state} disabled={disabled} onClick={()=>onChange(state)}><Icon size={20}/>{label(state)}</button>;})}</div>
  {confirmed&&<><small>{tr("meaning."+confirmed)}</small><button type="button" disabled={disabled} onClick={()=>onChange(undefined)}>{tr("clear")}</button></>}
  <small>{tr("help")}</small>
 </section>;
}
