import {EnvironmentSpatialGpuMatrix} from "./EnvironmentSpatialGpuMatrix";
import {useEffect,useRef,useState} from "react";
import {useI18n} from "../../i18n";
import type {SpatialPreviewKind} from "./spatialFilterPreviewModel";
import type {SpatialQuality} from "./spatialSamplingModel";
import {runSpatialGpuLab,type SpatialGpuReport} from "./spatialGpuLab";
export function EnvironmentSpatialGpuLab({kind,intensity,quality}:{kind:SpatialPreviewKind;intensity:number;quality:SpatialQuality}){
 const {t,language}=useI18n(),tr=(key:string)=>t("environment.spatial."+key);
 const [report,setReport]=useState<SpatialGpuReport|null>(null);
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  if(report?.status!=="ok")return;
  const ctx=ref.current?.getContext("2d");if(!ctx)return;
  const frame=ctx.createImageData(report.width,report.height);frame.data.set(report.output);ctx.putImageData(frame,0,0);
 },[report]);
 const fmt=(n:number)=>new Intl.NumberFormat(language,{maximumFractionDigits:2}).format(n);
 return <section className="env-item">
  <h3 className="env-subheading">{tr("gpuTitle")}</h3>
  <p>{tr("gpuHelp")}</p>
  <button type="button" onClick={()=>{try{setReport(runSpatialGpuLab(kind,intensity,quality));}catch{setReport({status:"error"});}}}>{tr("gpuRun")}</button>
  {report&&report.status!=="ok"&&<p role="status">{tr(report.status==="unavailable"?"gpuUnavailable":"gpuError")}</p>}
  {report?.status==="ok"&&<>
   <canvas ref={ref} width={report.width} height={report.height} style={{width:"100%",height:"auto",display:"block"}} aria-hidden="true"/>
   <dl>
    <dt>{tr("gpuCpuTime")}</dt><dd>{fmt(report.cpuMs)} ms</dd>
    <dt>{tr("gpuSetupTime")}</dt><dd>{fmt(report.setupMs)} ms</dd>
    <dt>{tr("gpuDrawTime")}</dt><dd>{fmt(report.gpuMs)} ms</dd>
    <dt>{tr("gpuDifferent")}</dt><dd>{report.comparison.different} / {report.comparison.pixels}</dd>
    <dt>{tr("gpuMaxDelta")}</dt><dd>{report.comparison.maxDelta} / 255</dd>
    <dt>{tr("gpuHiddenDifferent")}</dt><dd>{report.hiddenComparison.different}</dd>
    <dt>{tr("matrixZero")}</dt><dd>{report.zeroComparison.different}</dd>
   </dl>
   <p role="status">{tr(report.hiddenComparison.different===0?"gpuHiddenPass":"gpuHiddenFail")}</p>
  </>}
  <small>{tr("gpuNote")}</small>
  <EnvironmentSpatialGpuMatrix/>
 </section>;
}
