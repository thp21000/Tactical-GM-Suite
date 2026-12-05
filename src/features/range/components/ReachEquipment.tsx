import {useState} from "react";
import {Plus,Trash2,Crosshair} from "lucide-react";
import {useI18n} from "../../../i18n";
import {FIST,FACTOR_COLORS,reachFactors,classifyReach,type EquippedReach,type ReachCategory,type ReachObject} from "../services/reachModel";
import {createMeasurement} from "../services/rangeGeometry";
import {formatDistance,formatNumber} from "../services/rangeUnits";
import type {RangeTrackedItem,RangeGridInfo} from "../rangeTypes";
type Props={objects:EquippedReach[];library:ReachCategory[];isGm:boolean;grid:RangeGridInfo;geometry?:RangeTrackedItem;others:RangeTrackedItem[];pending:boolean;onChange:(fn:(objects:EquippedReach[])=>EquippedReach[])=>void;onToggleShow:(id:string,show:boolean)=>void};
export function ReachEquipment({objects,library,isGm,grid,geometry,others,pending,onChange,onToggleShow}:Props){
 const {language,t}=useI18n(),tr=(key:string)=>t("range."+key);
 const [adding,setAdding]=useState(false),[selected,setSelected]=useState("");
 const items=library.flatMap(c=>c.objects).filter(x=>!objects.some(o=>o.id===x.id));
 const distance=(o:ReachObject)=>o.meters==="contact"?tr("contact"):formatNumber(o.meters,language)+" m";
 const penalty=(n:number)=>n===0?"0":"−"+Math.abs(n);
 const measurements=geometry?others.map(target=>createMeasurement(geometry,target,grid,{measurementMode:"center-to-center",defaultUnit:"meters",presets:[]})).sort((a,b)=>a.distancePixels-b.distancePixels):[];
 return <div className="reach-equipment">
  {isGm?<button type="button" className="range-primary" aria-expanded={adding} onClick={()=>setAdding(v=>!v)}><Plus size={14}/>{tr("equipObject")}</button>:null}
  {adding&&isGm?<div className="range-fields"><label className="range-field">{tr("chooseObject")}<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">{tr("chooseObject")}</option>{library.map(c=><optgroup key={c.id} label={c.name}>{c.objects.filter(o=>items.some(i=>i.id===o.id)).map(o=><option key={o.id} value={o.id}>{o.name} · {distance(o)}</option>)}</optgroup>)}</select></label><button type="button" disabled={!items.some(i=>i.id===selected)} onClick={()=>{const obj=items.find(i=>i.id===selected);if(obj)onChange(old=>old.some(o=>o.id===obj.id)?old:[...old,{...obj,show:false}]);setSelected("");setAdding(false);}}>{tr("confirm")}</button></div>:null}
  {objects.map(o=>{
   const factors=reachFactors(o,grid);
   return <section className="reach-object" key={o.id}>
    <div className="reach-object-header"><div><strong>{o.id===FIST.id?tr("fist"):o.name}</strong><small>{distance(o)}</small></div><button className="range-toggle" type="button" aria-pressed={o.show} disabled={!isGm} onClick={()=>onToggleShow(o.id,!o.show)}><Crosshair size={14}/>{tr("reachCircles")}</button>{o.id!==FIST.id&&isGm?<button className="range-icon" type="button" aria-label={tr("removeObject")+" "+o.name} onClick={()=>onChange(old=>old.filter(x=>x.id!==o.id))}><Trash2 size={14}/></button>:null}</div>
    {o.description?<p className="reach-description">{o.description}</p>:null}
    {o.show?<><div className="reach-factors">{factors.map(f=><div key={f.factor} style={{borderColor:f.color}}><span style={{color:f.color}}>{o.meters==="contact"?tr("contact"):formatNumber(f.meters,language)+" m"}</span><strong>{penalty(f.penalty)}</strong></div>)}</div>
    {!factors.length?<p>{tr("gridUnknown")}</p>:null}
    <div className="range-token-results">{pending?<p>{tr("calculating")}</p>:measurements.length?measurements.map(m=>{
     const result=classifyReach(o,m,grid);
     return <div className="range-token-result" key={m.id}><span>{m.target.name}</span><small>{formatDistance(m,"meters",language)}</small><span className="reach-target-status" style={{color:result.status==="in-range"?result.color:result.status==="out-of-range"?"#ff9797":"#efd091"}}>{result.status==="in-range"?tr("factor")+" "+result.factor+" · "+penalty(result.penalty):tr("reachStatus."+result.status)}</span></div>;
    }):<p>{tr("noVisibleTargets")}</p>}</div></>:null}
   </section>;
  })}
 </div>;
}
