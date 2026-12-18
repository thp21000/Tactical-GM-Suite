import {useEffect,useRef,useState} from "react";
import {useI18n} from "../../i18n";
import {APP_VERSION,APP_COMMIT} from "../../core/constants/version";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {createSpatialGpuSession} from "./spatialGpuLab";
import {SPATIAL_GPU_CASES,spatialMatrixSummary,spatialMatrixReport,type SpatialMatrixRow} from "./spatialGpuMatrixModel";
export function EnvironmentSpatialGpuMatrix(){
 const {t,language}=useI18n(),tr=(key:string)=>t("environment.spatial."+key);
 const [rows,setRows]=useState<SpatialMatrixRow[]>([]),[busy,setBusy]=useState(false),[setup,setSetup]=useState<number|null>(null),[error,setError]=useState(false);
 const epoch=useRef(0),locked=useRef(false),mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;epoch.current++;};},[]);
 const run=async()=>{
  if(locked.current)return;locked.current=true;
  const ticket=++epoch.current,current=()=>epoch.current===ticket;
  setBusy(true);setRows([]);setSetup(null);setError(false);
  let session:ReturnType<typeof createSpatialGpuSession>|undefined;
  try{
   // Let the browser paint the busy state before synchronous GL initialization.
   await new Promise<void>(resolve=>setTimeout(resolve,0));if(!current())return;
   session=createSpatialGpuSession();
   if(session.status!=="ok"){setRows(SPATIAL_GPU_CASES.map(c=>({...c,status:session!.status==="unavailable"?"unavailable":"error"})));return;}
   setSetup(session.setupMs);
   const completed:SpatialMatrixRow[]=[];
   for(const c of SPATIAL_GPU_CASES){
    if(!current())return;
    const r=session.run(c.kind,c.intensity,c.quality);
    completed.push(r.status==="ok"?{...c,status:"ok",metrics:{cpuMs:r.cpuMs,gpuMs:r.gpuMs,different:r.comparison.different,maxDelta:r.comparison.maxDelta,hiddenDifferent:r.hiddenComparison.different,zeroDifferent:r.zeroComparison.different}}:{...c,status:r.status});
    setRows([...completed]);
    await new Promise<void>(resolve=>setTimeout(resolve,0));
   }
  }catch{if(current())setError(true);}
  finally{if(session?.status==="ok")session.close();locked.current=false;if(mounted.current)setBusy(false);}
 };
 const stop=()=>{epoch.current++;};
 const summary=spatialMatrixSummary(rows),fmt=(n:number)=>new Intl.NumberFormat(language,{maximumFractionDigits:2}).format(n);
 const download=()=>{
  try{
   const report=spatialMatrixReport(rows,APP_VERSION,APP_COMMIT,setup,Date.now());
   const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"})),a=document.createElement("a");
   a.href=url;a.download="tgm-spatial-matrix-"+APP_VERSION+".json";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch{setError(true);}
 };
 return <EnvironmentDisclosure label={tr("matrixTitle")}>
  <p>{tr("matrixHelp")}</p>
  <div className="core-ws-actions"><button type="button" disabled={busy} onClick={()=>void run()}>{tr("matrixRun")}</button>
   {busy&&<button type="button" onClick={stop}>{tr("matrixCancel")}</button>}
   <button type="button" disabled={busy||!rows.length} onClick={download}>{tr("matrixExport")}</button></div>
  {error&&<p role="alert">{tr("gpuError")}</p>}
  <p role="status">{summary.completed} / {summary.total} · {tr("matrixExact")} : {summary.exact} · {tr("matrixReview")} : {summary.review} · {tr("matrixFailed")} : {summary.failed} · {tr("matrixUnavailable")} : {summary.unavailable}</p>
  {setup!==null&&<small>{tr("gpuSetupTime")} : {fmt(setup)} ms</small>}
  {rows.map(r=><div className="env-item" key={r.kind+":"+r.quality}>
   <strong>{tr(r.kind)} · {t("environment.render."+r.quality)}</strong>
   {r.status==="ok"?<><p>{tr(r.metrics.hiddenDifferent||r.metrics.zeroDifferent?"matrixFailed":r.metrics.different?"matrixReview":"matrixExact")}</p>
    <small>CPU {fmt(r.metrics.cpuMs)} ms · WebGL {fmt(r.metrics.gpuMs)} ms</small>
    <small>{tr("gpuDifferent")} : {r.metrics.different} · {tr("gpuMaxDelta")} : {r.metrics.maxDelta} / 255</small>
    <small>{tr("gpuHiddenDifferent")} : {r.metrics.hiddenDifferent} · {tr("matrixZero")} : {r.metrics.zeroDifferent}</small>
   </>:<p>{tr(r.status==="unavailable"?"matrixUnavailable":"matrixFailed")}</p>}
  </div>)}
  <small>{tr("matrixNote")}</small>
 </EnvironmentDisclosure>;
}
