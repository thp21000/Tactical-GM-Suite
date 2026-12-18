import {useEffect,useMemo,useRef,useState} from "react";
import {useI18n} from "../../i18n";
import {EnvironmentSpatialGpuLab} from "./EnvironmentSpatialGpuLab";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {sampleSpatialFixture,spatialFixture,SPATIAL_QUALITIES,spatialTapBudget,type SpatialQuality} from "./spatialSamplingModel";
import type {SpatialPreviewKind} from "./spatialFilterPreviewModel";
function Raster({pixels,width,height}:{pixels:Uint8ClampedArray;width:number;height:number}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const ctx=ref.current?.getContext("2d");if(!ctx)return;
  const frame=ctx.createImageData(width,height);frame.data.set(pixels);ctx.putImageData(frame,0,0);
 },[pixels,width,height]);
 return <canvas ref={ref} width={width} height={height} style={{width:"100%",height:"auto",display:"block"}} aria-hidden="true"/>;
}
export function EnvironmentSpatialSampling({kind,intensity}:{kind:SpatialPreviewKind;intensity:number}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.spatial."+key);
 const [quality,setQuality]=useState<SpatialQuality>("medium"),[covered,setCovered]=useState(true),[variant,setVariant]=useState(false);
 const fixture=useMemo(()=>spatialFixture(variant,covered),[variant,covered]);
 const result=useMemo(()=>sampleSpatialFixture(fixture.source,fixture.mask,fixture.width,fixture.height,kind,intensity,quality),[fixture,kind,intensity,quality]);
 const baseline=useMemo(()=>sampleSpatialFixture(fixture.source,fixture.mask,fixture.width,fixture.height,kind,0,quality),[fixture,kind,quality]);
 return <EnvironmentDisclosure label={tr("samplingTitle")}>
  <p>{tr("samplingHelp")}</p>
  <label>{tr("samplingQuality")} <select value={quality} onChange={e=>setQuality(e.target.value as SpatialQuality)}>{SPATIAL_QUALITIES.map(q=><option key={q} value={q}>{t("environment.render."+q)}</option>)}</select></label>
  <label><input type="checkbox" checked={covered} onChange={e=>setCovered(e.target.checked)}/> {tr("samplingFog")}</label>
  <button type="button" disabled={!covered} onClick={()=>setVariant(v=>!v)}>{tr("samplingSecret")}</button>
  {baseline&&result&&<>
   <div className="env-grade-comparison"><div><small>{tr("before")}</small><Raster pixels={baseline.output} width={fixture.width} height={fixture.height}/></div><div><small>{tr("after")}</small><Raster pixels={result.output} width={fixture.width} height={fixture.height}/></div></div>
   <dl><dt>{tr("samplingBudget")}</dt><dd>{spatialTapBudget(kind,quality)}</dd><dt>{tr("samplingAccepted")}</dt><dd>{result.accepted}</dd><dt>{tr("samplingRejected")}</dt><dd>{result.rejected}</dd></dl>
  </>}
  <small>{tr("samplingNote")}</small>
  <EnvironmentSpatialGpuLab key={kind+":"+intensity+":"+quality} kind={kind} intensity={intensity} quality={quality}/>
 </EnvironmentDisclosure>;
}
