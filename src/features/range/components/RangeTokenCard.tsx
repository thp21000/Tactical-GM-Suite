import {ChevronDown,Ruler,Footprints,Crosshair,EyeOff,MapPin,User,Users,Swords,Box} from "lucide-react";
import {useI18n} from "../../../i18n";
import {useRememberedFlag} from "../../../shared/hooks/useRememberedUi";
import {uiEntityKey} from "../../../core/storage/uiMemory";
import {createMeasurement} from "../services/rangeGeometry";
import {formatDistance,formatNumber,rangeUnits,unitToPixels} from "../services/rangeUnits";
import {movementRadii,type RangeTokenProfile} from "../services/rangeTokenProfile";
import {RangeNumberField} from "./RangeNumberField";
import type {RangeTrackedItem,RangeGridInfo,RangeDistanceUnit,RangePreset} from "../rangeTypes";

type Props={id:string;name:string;type:string;hidden:boolean;profile:RangeTokenProfile;view:"distance"|"movement"|"reach";isGm:boolean;grid:RangeGridInfo;geometry?:RangeTrackedItem;others:RangeTrackedItem[];isOrigin:boolean;isTarget:boolean;geometryPending:boolean;armed:boolean;presets:RangePreset[];onPatch:(patch:Partial<RangeTokenProfile>)=>void;onPoint:()=>void};
const COLORS=["#50d88a","#ffbd50","#f05b61"];
export function RangeTokenCard({id,name,type,hidden,profile:p,view,isGm,grid,geometry,others,isOrigin,isTarget,geometryPending,armed,presets,onPatch,onPoint}:Props){
 const {language,t}=useI18n();const tr=(key:string)=>t("range."+key);
 const [open,setOpen]=useRememberedFlag(uiEntityKey("range/token/"+view,id),false);
 const Icon=type==="pc"?User:type==="npc"?Users:type==="enemy"?Swords:Box;
 const fmt=(n:number,u:RangeDistanceUnit)=>formatNumber(n,language)+" "+tr("unitShort."+u);
 const unitSelect=(value:RangeDistanceUnit,change:(value:RangeDistanceUnit)=>void)=><select value={value} disabled={!isGm} onChange={e=>change(e.target.value as RangeDistanceUnit)}>{rangeUnits.map(u=><option key={u} value={u}>{tr("unit."+u)}</option>)}</select>;
 const results=geometry?others.map(target=>createMeasurement(geometry,target,grid,{measurementMode:p.mode,defaultUnit:p.distanceUnit,presets:[],rangeOverride:p.reachValue,rangeOverrideUnit:p.reachUnit})).sort((a,b)=>a.distancePixels-b.distancePixels||a.target.name.localeCompare(b.target.name,language)):[];
 const ribbonTarget=p.ribbonPoint?{id:"point",itemId:"point",name:tr("point"),center:p.ribbonPoint}:undefined;
 const ribbonDistance=geometry&&ribbonTarget?formatDistance(createMeasurement(geometry,ribbonTarget,grid,{measurementMode:"center-to-center",defaultUnit:p.distanceUnit,presets:[]}),p.distanceUnit,language):"—";
 const radii=movementRadii(p,grid);
 return <article className="range-token core-ws-surface" data-hidden={hidden}>
  <button className="range-token-head" type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Icon size={18}/><span><strong>{name}</strong><small>{t("initiative.type_"+type)}{hidden?" · "+tr("hiddenToken"):""}{isOrigin?" · "+tr("origin"):isTarget?" · "+tr("targetTag"):""}</small></span>{hidden?<EyeOff size={15}/>:null}<ChevronDown size={16} style={{transform:open?"none":"rotate(-90deg)"}}/></button>
  {view==="distance"?<>
   <div className="range-toggle-row">
    <button className="range-toggle" type="button" disabled={!isGm} aria-pressed={p.ribbon} onClick={()=>p.ribbon?onPatch({ribbon:false}):p.ribbonPoint?onPatch({ribbon:true}):onPoint()}><Ruler size={14}/>{tr("ribbon")}</button>
    <button className="range-toggle" type="button" disabled={!isGm} aria-pressed={p.distances} onClick={()=>onPatch({distances:!p.distances})}><Crosshair size={14}/>{tr("visibleDistances")}</button>
    <button className="range-toggle" type="button" disabled={!isGm} aria-pressed={p.arrows} onClick={()=>onPatch({arrows:!p.arrows})}>{tr("mapArrows")}</button>
    {p.ribbon&&p.ribbonPoint?<strong>{ribbonDistance}</strong>:null}
   </div>
   {armed?<p className="range-warning">{tr("pointHelp")}</p>:null}
   {isGm&&p.ribbonPoint?<button type="button" onClick={onPoint}><MapPin size={14}/>{tr("changePoint")}</button>:null}
   {open?<div className="range-fields"><label className="range-field">{tr("mode")}<select disabled={!isGm} value={p.mode} onChange={e=>onPatch({mode:e.target.value==="edge-to-edge"?"edge-to-edge":"center-to-center"})}><option value="center-to-center">{tr("center")}</option><option value="edge-to-edge">{tr("edge")}</option></select></label><label className="range-field">{tr("unitLabel")}{unitSelect(p.distanceUnit,distanceUnit=>onPatch({distanceUnit}))}</label>
    {isGm&&!p.ribbonPoint?<button className="range-primary" type="button" onClick={onPoint}><MapPin size={14}/>{tr(p.ribbonPoint?"changePoint":"choosePoint")}</button>:null}
    {isGm&&p.ribbonPoint?<button type="button" onClick={()=>onPatch({ribbon:false,ribbonPoint:undefined})}>{tr("clearPoint")}</button>:null}</div>:null}
   {p.distances?<div className="range-token-results">{geometryPending?<p>{tr("calculating")}</p>:results.length?results.map(m=><div key={m.id} className="range-token-result"><span>{m.target.name}{m.usedCenterFallback?<small> · {tr("fallback")}</small>:null}</span><strong>{formatDistance(m,p.distanceUnit,language)}</strong></div>):<p>{tr("noVisibleTargets")}</p>}</div>:null}
  </>:view==="movement"?<>
   <div className="range-toggle-row"><button className="range-toggle" type="button" aria-pressed={p.circles} disabled={!isGm} onClick={()=>onPatch({circles:!p.circles})}><Footprints size={15}/>{tr("circles")}</button><strong>{fmt(p.speed,p.movementUnit)} / {tr("oneAction")}</strong></div>
   <div className="range-radii">{[1,2,3].map((n,i)=><div key={n}><span style={{color:COLORS[i]}}>● {n} {tr(n===1?"oneAction":"multipleActions")}</span><strong>{fmt(p.speed*n/p.terrain,p.movementUnit)}</strong></div>)}</div>
   {p.circles&&p.speed>0&&!radii.length?<p className="range-warning">{tr("gridUnknown")}</p>:null}
   {open?<><div className="range-fields"><label className="range-field">{tr("speed")}<RangeNumberField value={p.speed} disabled={!isGm} onValue={speed=>onPatch({speed})}/></label><label className="range-field">{tr("unitLabel")}{unitSelect(p.movementUnit,movementUnit=>onPatch({movementUnit}))}</label></div>
    <label className="range-field">{tr("terrain")}<select value={p.terrain} disabled={!isGm} onChange={e=>onPatch({terrain:Number(e.target.value) as 1|2|3})}>{[1,2,3].map(n=><option key={n} value={n}>{tr("terrain."+n)}</option>)}</select></label></>:null}
  </>:<>
   <div className="range-toggle-row"><strong>{fmt(p.reachValue,p.reachUnit)}</strong><span>{tr(isOrigin?"origin":isTarget?"targetTag":"notSelected")}</span></div>
   {open?<><div className="range-fields"><label className="range-field">{tr("rangeValue")}<RangeNumberField value={p.reachValue} disabled={!isGm} onValue={reachValue=>onPatch({reachValue})}/></label><label className="range-field">{tr("unitLabel")}{unitSelect(p.reachUnit,reachUnit=>onPatch({reachUnit}))}</label></div>
   {isGm?<label className="range-field">{tr("preset")}<select value="" onChange={e=>{const preset=presets.find(x=>x.id===e.target.value);if(preset)onPatch({reachValue:preset.value,reachUnit:preset.unit});}}><option value="">{tr("choosePreset")}</option>{presets.map(pr=><option key={pr.id} value={pr.id}>{pr.isDefault?tr("preset."+pr.id):pr.name} · {fmt(pr.value,pr.unit)}</option>)}</select></label>:null}
   <label className="range-field">{tr("mode")}<select disabled={!isGm} value={p.mode} onChange={e=>onPatch({mode:e.target.value==="edge-to-edge"?"edge-to-edge":"center-to-center"})}><option value="center-to-center">{tr("center")}</option><option value="edge-to-edge">{tr("edge")}</option></select></label></>:null}
   {isOrigin?<div className="range-token-results">{geometryPending?<p>{tr("calculating")}</p>:results.length?results.map(m=><div key={m.id} className="range-token-result"><span>{m.target.name}</span><strong>{formatDistance(m,p.reachUnit,language)}</strong><span className="range-status" data-status={m.status}>{tr("reachStatus."+m.status)}</span></div>):<p>{tr("noTargets")}</p>}</div>:null}
  </>}
 </article>;
}
