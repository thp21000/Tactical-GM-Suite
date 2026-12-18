import {useId,useState} from "react";
import {useI18n} from "../../i18n";
import {EnvironmentSpatialSampling} from "./EnvironmentSpatialSampling";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {SPATIAL_PREVIEW_KINDS,spatialPreviewParameters,type SpatialPreviewKind} from "./spatialFilterPreviewModel";
// This fixture is authored SVG geometry only: no map image, SDK, room data,
// remote URL, canvas capture, storage or effect object.
function Fixture(){
 return <>
  <rect width="160" height="104" fill="#62794e"/>
  {Array.from({length:8},(_,i)=><path key={"v"+i} d={`M${i*20} 0v104`} stroke="#9bb082" strokeOpacity=".35"/>)}
  {Array.from({length:6},(_,i)=><path key={"h"+i} d={`M0 ${i*20}h160`} stroke="#9bb082" strokeOpacity=".35"/>)}
  <path d="M56 -5 Q16 35 70 53 T65 109H110Q130 70 96 48T109 -5Z" fill="#387a9b" stroke="#abd2d8" strokeWidth="2"/>
  <path d="M0 66 Q40 52 76 65 T160 63" fill="none" stroke="#c9b895" strokeWidth="9"/>
  <rect x="58" y="52" width="46" height="16" fill="#7c5541" stroke="#372f29" strokeWidth="2"/>
  {Array.from({length:7},(_,i)=><path key={i} d={`M${61+i*6} 53v14`} stroke="#c99969" strokeWidth="2"/>)}
  {[[18,18],[36,29],[26,86],[133,18],[144,40],[136,86]].map(([x,y],i)=><g key={i}><circle cx={x+2} cy={y+2} r="10" fill="#263e30"/><circle cx={x} cy={y} r="9" fill="#416941"/><circle cx={x-2} cy={y-3} r="5" fill="#94ac63"/></g>)}
  <rect x="115" y="47" width="29" height="23" fill="#e0cfab" stroke="#4a3b30" strokeWidth="2"/>
  <path d="M111 48l19-14 18 14z" fill="#a44d3d" stroke="#4a3b30" strokeWidth="1.5"/>
  <path d="M120 59h6v11h-6zM133 54h6v6h-6z" fill="#3c484b"/>
 </>;
}
function Sample({kind,intensity,local}:{kind:SpatialPreviewKind;intensity:number;local:boolean}){
 const id=useId(),filter=id+"-spatial",clip=id+"-clip",p=spatialPreviewParameters(kind,intensity);
 return <svg viewBox="0 0 160 104" aria-hidden="true">
  <defs>
   <clipPath id={clip}><rect x="43" y="20" width="83" height="65" rx="8"/></clipPath>
   <filter id={filter} filterUnits="userSpaceOnUse" x="0" y="0" width="160" height="104" colorInterpolationFilters="sRGB">
    {kind==="blur"?<feGaussianBlur stdDeviation={p.blur} edgeMode="duplicate"/>:kind==="chromatic"?<>
     <feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="red"/>
     <feOffset in="red" dx={p.chromatic} result="redShift"/>
     <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="green"/>
     <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="blue"/>
     <feOffset in="blue" dx={-p.chromatic} result="blueShift"/>
     <feBlend in="redShift" in2="green" mode="screen" result="rg"/>
     <feBlend in="rg" in2="blueShift" mode="screen"/>
    </>:<>
     <feTurbulence type={kind==="glitch"?"turbulence":"fractalNoise"} baseFrequency={p.frequency} numOctaves={2} seed={7} result="noise"/>
     <feDisplacementMap in="SourceGraphic" in2="noise" scale={p.displacement} xChannelSelector="R" yChannelSelector="G"/>
    </>}
   </filter>
  </defs>
  <Fixture/>
  {p.strength>0&&<g clipPath={local?"url(#"+clip+")":undefined}><g filter={"url(#"+filter+")"}><Fixture/></g></g>}
  {local&&<rect x="43" y="20" width="83" height="65" rx="8" fill="none" stroke="#fff" strokeWidth=".8" strokeDasharray="3 2"/>}
 </svg>;
}
export function EnvironmentSpatialPreview(){
 const {t}=useI18n(),tr=(key:string)=>t("environment.spatial."+key);
 const [kind,setKind]=useState<SpatialPreviewKind>("thermal"),[intensity,setIntensity]=useState(60),[local,setLocal]=useState(true);
 return <section className="env-item">
  <h3 className="env-subheading">{tr("title")}</h3>
  <p>{tr("help")}</p>
  <EnvironmentDisclosure label={tr("open")}>
   <label>{tr("kind")} <select value={kind} onChange={e=>setKind(e.target.value as SpatialPreviewKind)}>{SPATIAL_PREVIEW_KINDS.map(k=><option key={k} value={k}>{tr(k)}</option>)}</select></label>
   <label>{tr("intensity")} · {intensity}% <input type="range" min={0} max={100} step={5} value={intensity} onChange={e=>setIntensity(e.target.valueAsNumber)}/></label>
   <label><input type="checkbox" checked={local} onChange={e=>setLocal(e.target.checked)}/> {tr("local")}</label>
   <div className="env-grade-comparison"><div><small>{tr("before")}</small><Sample kind={kind} intensity={0} local={false}/></div><div><small>{tr("after")}</small><Sample kind={kind} intensity={intensity} local={local}/></div></div>
   <small>{tr("maskNote")}</small>
   <button type="button" onClick={()=>{setKind("thermal");setIntensity(60);setLocal(true);}}>{tr("reset")}</button>
   <EnvironmentSpatialSampling kind={kind} intensity={intensity}/>
  </EnvironmentDisclosure>
 </section>;
}
