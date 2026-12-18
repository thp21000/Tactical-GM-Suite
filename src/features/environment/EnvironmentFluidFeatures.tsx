import {useState} from "react";
import {Droplets,Mountain,EyeOff,Trash2} from "lucide-react";
import {useI18n} from "../../i18n";
import type {ZoneShape} from "./zoneModel";
import {MAX_FLUID_FEATURES,parseFluidFeatures,type FluidFeature} from "./fluidFeatureModel";
function bounds(shape:ZoneShape){
 if(shape.k==="rect")return {x:shape.x,y:shape.y,w:shape.w,h:shape.h};
 if(shape.k==="circle")return {x:shape.x-shape.r,y:shape.y-shape.r,w:shape.r*2,h:shape.r*2};
 const xs=shape.p.filter((_,i)=>i%2===0),ys=shape.p.filter((_,i)=>i%2===1),x=Math.min(...xs),y=Math.min(...ys);
 return {x,y,w:Math.max(1,Math.max(...xs)-x),h:Math.max(1,Math.max(...ys)-y)};
}
export function EnvironmentFluidFeatures({shape,features,onChange,disabled}:{shape:ZoneShape;features:FluidFeature[];onChange:(features:FluidFeature[]|undefined)=>void;disabled:boolean}){
 const {t}=useI18n(),tr=(k:string)=>t("environment.fluidFeature."+k);
 const [selected,setSelected]=useState(0),[error,setError]=useState(false);
 const b=bounds(shape),index=Math.min(selected,features.length-1),active=features[index];
 const side=Math.max(b.w,b.h,1),x=b.x+(b.w-side)/2,y=b.y+(b.h-side)/2;
 const update=(next:FluidFeature[])=>{const parsed=parseFluidFeatures(next);if(!parsed){setError(true);return;}setError(false);onChange(parsed.length?parsed:undefined);};
 const patch=(value:Partial<FluidFeature>)=>{if(active)update(features.map((f,i)=>i===index?{...f,...value}:f));};
 const add=(kind:FluidFeature["kind"])=>{
  if(features.length>=MAX_FLUID_FEATURES)return;
  const cx=b.x+b.w/2,cy=b.y+b.h/2,r=Math.min(10000,Math.max(1,Math.min(b.w,b.h)*.12),1000000-Math.abs(cx),1000000-Math.abs(cy));
  update([...features,{kind,x:cx,y:cy,r,strength:kind==="mask"?0:65}]);setSelected(features.length);
 };
 return <div className="env-item env-fluid-features">
  <p>{tr("help")}</p>
  <div className="env-preset-grid">{([["source",Droplets],["rock",Mountain],["mask",EyeOff]] as const).map(([kind,Icon])=><button type="button" key={kind} disabled={disabled||features.length>=MAX_FLUID_FEATURES} onClick={()=>add(kind)}><Icon size={20}/>{tr(kind)}</button>)}</div>
  <small>{features.length}/{MAX_FLUID_FEATURES} · {tr("diagram")}</small>
  <svg viewBox={x+" "+y+" "+side+" "+side} role="img" aria-label={tr("diagram")} className="env-fluid-diagram" onClick={e=>{
   if(disabled||!active)return;
   const matrix=e.currentTarget.getScreenCTM();if(!matrix)return;
   const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());patch({x:p.x,y:p.y});
  }}>
   {shape.k==="rect"?<rect x={shape.x} y={shape.y} width={shape.w} height={shape.h} fill="#367e9e" fillOpacity=".42"/>:shape.k==="circle"?<circle cx={shape.x} cy={shape.y} r={shape.r} fill="#367e9e" fillOpacity=".42"/>:<polygon points={shape.p.join(" ")} fill="#367e9e" fillOpacity=".42"/>}
   {features.map((f,i)=><g key={i}><circle cx={f.x} cy={f.y} r={f.r} fill={f.kind==="source"?"#58c8ec":f.kind==="rock"?"#72757b":"#272b32"} fillOpacity=".7" stroke={i===index?"#fff":"#adb9c4"} strokeWidth={side*.008}/><circle cx={f.x} cy={f.y} r={side*.012} fill="#fff"/></g>)}
  </svg>
  {features.map((f,i)=><button type="button" key={i} aria-pressed={i===index} disabled={disabled} onClick={()=>setSelected(i)}>{i+1}. {tr(f.kind)}</button>)}
  {active&&<>
   <small>{tr("move")}</small>
   <div className="env-field-pair">{(["x","y"] as const).map(k=><label key={k}>{k.toUpperCase()}<input disabled={disabled} type="number" step={.1} value={active[k]} onChange={e=>{if(Number.isFinite(e.target.valueAsNumber))patch({[k]:e.target.valueAsNumber});}}/></label>)}</div>
   <label>{tr("radius")}<input type="number" min={1} max={10000} step={.1} disabled={disabled} value={active.r} onChange={e=>{if(Number.isFinite(e.target.valueAsNumber))patch({r:e.target.valueAsNumber});}}/></label>
   {active.kind!=="mask"&&<label>{tr("strength")}<input type="range" min={0} max={100} disabled={disabled} value={active.strength} onChange={e=>patch({strength:e.target.valueAsNumber})}/> {active.strength}%</label>}
   <button type="button" disabled={disabled} onClick={()=>update(features.filter((_,i)=>i!==index))}><Trash2 size={15}/>{tr("remove")}</button>
  </>}
  {error&&<p role="alert">{tr("invalid")}</p>}
 </div>;
}
