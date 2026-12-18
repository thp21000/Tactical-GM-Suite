import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {ClipboardCheck,Download} from "lucide-react";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {APP_VERSION,APP_COMMIT} from "../../core/constants/version";
import {subscribeSceneReady,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {ENVIRONMENT_VALIDATION_CASES,environmentValidationSummary,environmentValidationReport,type EnvironmentValidationResults,type EnvironmentValidationResult} from "./environmentValidationModel";
export function EnvironmentValidation({obr}:{obr:ObrReadyState}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.validation."+key);
 const [results,setResults]=useState<EnvironmentValidationResults>({}),[ready,setReady]=useState(false),[error,setError]=useState(false);
 const epoch=useRef(0);
 useEffect(()=>{
  if(!obr.isAvailable||!obr.isReady){setReady(false);setResults({});return;}
  let live=true;
  const refresh=async()=>{
   const ticket=++epoch.current,room=OBR.room.id;
   setReady(false);setResults({});setError(false);
   try{const [role,scene]=await Promise.all([OBR.player.getRole(),OBR.scene.isReady()]);
    if(live&&ticket===epoch.current&&room===OBR.room.id)setReady(role==="GM"&&scene);
   }catch{if(live&&ticket===epoch.current)setError(true);}
  };
  let identity="";
  const offScene=subscribeSceneReady(()=>void refresh()),offPlayer=subscribePlayerChange(p=>{
   const next=p.id+"/"+p.role;if(next!==identity){identity=next;void refresh();}
  });
  void refresh();return()=>{live=false;epoch.current++;offScene();offPlayer();};
 },[obr.isAvailable,obr.isReady]);
 const totals=environmentValidationSummary(results);
 const download=async()=>{
  const ticket=epoch.current,room=OBR.room.id;
  try{
   if(!ready||await OBR.player.getRole()!=="GM"||ticket!==epoch.current||room!==OBR.room.id)return;
   const report=environmentValidationReport(results,APP_VERSION,APP_COMMIT,Date.now());
   const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"})),a=document.createElement("a");
   a.href=url;a.download="tgm-environment-validation-"+APP_VERSION+".json";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch{if(ticket===epoch.current)setError(true);}
 };
 return <section className="env-item">
  <h3 className="env-subheading"><ClipboardCheck size={17} aria-hidden="true"/>{tr("title")}</h3>
  <p>{tr("help")}</p>
  {!ready&&<small>{tr("unavailable")}</small>}
  {error&&<p role="alert">{t("environment.diagnostics.error")}</p>}
  <p role="status">{t("environment.visionSafety.pass")} : {totals.pass} · {t("environment.visionSafety.fail")} : {totals.fail} · {t("environment.visionSafety.untested")} : {totals.untested}</p>
  <EnvironmentDisclosure label={tr("checklist")}>
   {ENVIRONMENT_VALIDATION_CASES.map(id=><label key={id}>{tr("case."+id)}
    <select disabled={!ready} value={results[id]??"untested"} onChange={e=>setResults(old=>({...old,[id]:e.target.value as EnvironmentValidationResult}))}>
     {(["untested","pass","fail"] as const).map(s=><option key={s} value={s}>{t("environment.visionSafety."+s)}</option>)}
    </select>
   </label>)}
   <small>{tr(totals.complete?"complete":"pending")}</small>
   <div className="core-ws-actions"><button type="button" disabled={!ready} onClick={()=>void download()}><Download size={15}/>{tr("export")}</button>
    <button type="button" disabled={!ready||totals.untested===ENVIRONMENT_VALIDATION_CASES.length} onClick={()=>{if(window.confirm(tr("resetConfirm")))setResults({});}}>{tr("reset")}</button></div>
  </EnvironmentDisclosure>
 </section>;
}
