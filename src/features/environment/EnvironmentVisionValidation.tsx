import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {ShieldCheck,RefreshCw,Square} from "lucide-react";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneReady,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {VISION_VALIDATION_CASES,validationTotals,type VisionValidationCase,type VisionValidationResult} from "./visionSafetyModel";
import {inspectLocalVision,requestVisionStop} from "./visionSafetyService";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
export function EnvironmentVisionValidation({obr}:{obr:ObrReadyState}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.visionSafety."+key);
 const [counts,setCounts]=useState<Awaited<ReturnType<typeof inspectLocalVision>>>(null),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
 const [results,setResults]=useState<Partial<Record<VisionValidationCase,VisionValidationResult>>>({});
 const epoch=useRef(0),lock=useRef(false);
 useEffect(()=>{
  if(!obr.isAvailable||!obr.isReady)return;
  let identity="";
  const reset=()=>{epoch.current++;lock.current=false;setCounts(null);setBusy(false);setStatus("");setResults({});};
  const scene=subscribeSceneReady(reset),player=subscribePlayerChange(p=>{const next=p.id+"/"+p.role;if(identity!==next){identity=next;reset();}});
  return()=>{epoch.current++;lock.current=false;scene();player();};
 },[obr.isAvailable,obr.isReady]);
 const action=async(stop:boolean)=>{
  if(lock.current||!obr.isAvailable||!obr.isReady)return;
  const ticket=++epoch.current,room=OBR.room.id,current=()=>epoch.current===ticket&&OBR.room.id===room;
  lock.current=true;setBusy(true);setCounts(null);setStatus("");
  try{
   if(stop){const sent=await requestVisionStop(current);if(current())setStatus(sent?"requested":"unavailable");}
   else{const observed=await inspectLocalVision(current);if(current()){setCounts(observed);setStatus(observed?"observed":"unavailable");}}
  }catch{if(current())setStatus("error");}
  finally{if(epoch.current===ticket){lock.current=false;setBusy(false);}}
 };
 const totals=validationTotals(results);
 return <section className="env-item">
  <h3 className="env-subheading"><ShieldCheck size={17}/>{tr("title")}</h3>
  <p>{tr("help")}</p>
  <div className="core-ws-actions"><button type="button" disabled={busy||!obr.isReady} onClick={()=>void action(true)}><Square size={15}/>{tr("stop")}</button><button type="button" disabled={busy||!obr.isReady} onClick={()=>void action(false)}><RefreshCw size={15}/>{tr("inspect")}</button></div>
  {status&&<p role="status">{tr(status)}</p>}
  {counts&&<dl><dt>{tr("preview")}</dt><dd>{counts.preview}</dd><dt>{tr("pilot")}</dt><dd>{counts.pilot}</dd></dl>}
  <EnvironmentDisclosure label={tr("checklist")}>
   <small>{tr("manual")}</small>
   <p>{tr("pass")} : {totals.pass} · {tr("fail")} : {totals.fail} · {tr("untested")} : {totals.untested}</p>
   {VISION_VALIDATION_CASES.map(key=><label key={key}>{tr("case."+key)}<select value={results[key]??"untested"} onChange={e=>setResults(old=>({...old,[key]:e.target.value as VisionValidationResult}))}>{(["untested","pass","fail"] as const).map(s=><option key={s} value={s}>{tr(s)}</option>)}</select></label>)}
   <small>{tr(totals.complete?"manualComplete":"manualPending")}</small>
  </EnvironmentDisclosure>
 </section>;
}
