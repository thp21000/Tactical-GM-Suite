import {DisclosureChevron} from "../../../shared/components/DisclosureFrame";
import {useAppPreferences} from "../../../core/preferences/AppPreferencesProvider";
import {useState} from "react";
import {Ruler,Footprints,Crosshair,EyeOff,MapPin,User,Users,Swords,Box} from "lucide-react";
import {useI18n} from "../../../i18n";
import {useRememberedFlag} from "../../../shared/hooks/useRememberedUi";
import {uiEntityKey} from "../../../core/storage/uiMemory";
import {createMeasurement} from "../services/rangeGeometry";
import {formatDistance,formatNumber,rangeUnits,unitToPixels} from "../services/rangeUnits";
import {movementRadii,movementBudget,type RangeTokenProfile} from "../services/rangeTokenProfile";
import {RangeNumberField} from "./RangeNumberField";
import {ReachEquipment} from "./ReachEquipment";
import type {ReachCategory,EquippedReach} from "../services/reachModel";
import type {RangeTrackedItem,RangeGridInfo,RangeDistanceUnit,RangeMeasurementMode} from "../rangeTypes";

type Props={combatFocus:boolean;current:boolean;id:string;name:string;type:string;hidden:boolean;profile:RangeTokenProfile;view:"distance"|"movement"|"reach";isGm:boolean;canControl:boolean;grid:RangeGridInfo;geometry?:RangeTrackedItem;others:RangeTrackedItem[];isOrigin:boolean;isTarget:boolean;geometryPending:boolean;armed:boolean;library:ReachCategory[];onReachChange:(fn:(objects:EquippedReach[])=>EquippedReach[])=>void;onToggleReach:(id:string,show:boolean)=>void;onPatch:(patch:Partial<RangeTokenProfile>)=>void;onPoint:()=>void};
const COLORS=["#50d88a","#ffbd50","#f05b61"];
export function RangeTokenCard({combatFocus,current,id,name,type,hidden,profile:p,view,isGm,canControl,grid,geometry,others,isOrigin,isTarget,geometryPending,armed,library,onReachChange,onToggleReach,onPatch,onPoint}:Props){
 const {gameSystem:system}=useAppPreferences();const dnd=system==="DND5E";
 const {language,t}=useI18n();const tr=(key:string)=>t("range."+key);
 const [remembered,setRemembered]=useRememberedFlag(uiEntityKey("range/token/"+view,id),false);
 const [manual,setManual]=useState<boolean|null>(null);
 const canSeeDetails=isGm||type==="pc"||canControl;
 const open=canSeeDetails&&(combatFocus?(manual??current):remembered);
 const toggleOpen=()=>combatFocus?setManual(!open):setRemembered(!open);
 const Icon=type==="pc"?User:type==="npc"?Users:type==="enemy"?Swords:Box;
 const fmt=(n:number,u:RangeDistanceUnit)=>formatNumber(n,language)+" "+tr("unitShort."+u);
 const unitSelect=(value:RangeDistanceUnit,change:(value:RangeDistanceUnit)=>void)=><select value={value} disabled={!canControl} onChange={e=>change(e.target.value as RangeDistanceUnit)}>{rangeUnits.map(u=><option key={u} value={u}>{tr("unit."+u)}</option>)}</select>;
 const results=view==="distance"&&canSeeDetails&&p.distances&&!geometryPending&&geometry?others.map(target=>createMeasurement(geometry,target,grid,{measurementMode:p.mode,defaultUnit:p.distanceUnit,presets:[],rangeOverride:p.reachValue,rangeOverrideUnit:p.reachUnit})).sort((a,b)=>a.distancePixels-b.distancePixels||a.target.name.localeCompare(b.target.name,language)):[];
 const ribbonTarget=p.ribbonPoint?{id:"point",itemId:"point",name:tr("point"),center:p.ribbonPoint}:undefined;
 const ribbonDistance=view==="distance"&&p.ribbon&&canSeeDetails&&geometry&&ribbonTarget?formatDistance(createMeasurement(geometry,ribbonTarget,grid,{measurementMode:dnd&&p.mode==="square-grid"?"square-grid":"center-to-center",defaultUnit:p.distanceUnit,presets:[]}),p.distanceUnit,language):"—";
 const radii=view==="movement"&&open?movementRadii(p,grid,system):[];
 return <article className="range-token core-ws-surface" data-hidden={hidden} data-current={current}>
  <button className="range-token-head" type="button" aria-expanded={open} disabled={!canSeeDetails} onClick={toggleOpen}><Icon size={18}/><span><strong>{name}</strong><small>{t("initiative.type_"+type)}{hidden?" · "+tr("hiddenToken"):""}{current?" · "+t("initiative.active"):""}{view==="reach"?"":isOrigin?" · "+tr("origin"):isTarget?" · "+tr("targetTag"):""}</small></span>{hidden?<EyeOff size={15}/>:null}<DisclosureChevron/></button>
  {!canSeeDetails?null:view==="distance"?<>
   <div className="range-toggle-row">
    <button className="range-toggle" type="button" disabled={!canControl} aria-pressed={p.ribbon} onClick={()=>p.ribbon?onPatch({ribbon:false}):p.ribbonPoint?onPatch({ribbon:true}):onPoint()}><Ruler size={14}/>{tr("ribbon")}</button>
    <button className="range-toggle" type="button" disabled={!canControl} aria-pressed={p.distances} onClick={()=>onPatch({distances:!p.distances})}><Crosshair size={14}/>{tr("visibleDistances")}</button>
    <button className="range-toggle" type="button" disabled={!canControl} aria-pressed={p.arrows} onClick={()=>onPatch({arrows:!p.arrows})}>{tr("mapArrows")}</button>
    {p.ribbon&&p.ribbonPoint?<strong>{ribbonDistance}</strong>:null}
   </div>
   {armed?<p className="range-warning">{tr("pointHelp")}</p>:null}
   {canControl&&p.ribbonPoint?<button type="button" onClick={onPoint}><MapPin size={14}/>{tr("changePoint")}</button>:null}
   {open?<div className="range-fields"><label className="range-field">{tr("mode")}<select disabled={!canControl} value={p.mode} onChange={e=>onPatch({mode:e.target.value as RangeMeasurementMode})}>{dnd?<option value="square-grid">{tr("squareGrid")}</option>:null}<option value="center-to-center">{tr("center")}</option><option value="edge-to-edge">{tr("edge")}</option></select></label><label className="range-field">{tr("unitLabel")}{unitSelect(p.distanceUnit,distanceUnit=>onPatch({distanceUnit}))}</label>
    {canControl&&!p.ribbonPoint?<button className="range-primary" type="button" onClick={onPoint}><MapPin size={14}/>{tr(p.ribbonPoint?"changePoint":"choosePoint")}</button>:null}
    {canControl&&p.ribbonPoint?<button type="button" onClick={()=>onPatch({ribbon:false,ribbonPoint:undefined})}>{tr("clearPoint")}</button>:null}</div>:null}
   {p.distances?<div className="range-token-results">{geometryPending?<p>{tr("calculating")}</p>:results.length?results.map(m=><div key={m.id} className="range-token-result"><span>{m.target.name}{m.usedCenterFallback?<small> · {tr("fallback")}</small>:null}</span><strong>{formatDistance(m,p.distanceUnit,language)}</strong></div>):<p>{tr("noVisibleTargets")}</p>}</div>:null}
  </>:view==="movement"?open?<>
   <div className="range-toggle-row"><button className="range-toggle" type="button" aria-pressed={p.circles} disabled={!canControl} onClick={()=>onPatch({circles:!p.circles})}><Footprints size={15}/>{tr("circles")}</button><strong>{fmt(p.speed,p.movementUnit)} / {tr(dnd?"turn":"oneAction")}</strong></div>
   <div className="range-radii">{movementBudget(p,system).map((value,i)=><div key={i}><span style={{color:COLORS[i]}}>● {dnd?tr(i===0?"normalMove":"dashMove"):(i+1)+" "+tr(i===0?"oneAction":"multipleActions")}</span><strong>{fmt(value,p.movementUnit)}</strong></div>)}</div>
   {dnd?<p className="range-warning">{tr("dndMovementHelp")}</p>:null}
   {p.circles&&p.speed>0&&!radii.length?<p className="range-warning">{tr("gridUnknown")}</p>:null}
   <div className="range-fields"><label className="range-field">{tr(dnd?"speedTurn":"speed")}<RangeNumberField value={p.speed} disabled={!canControl} onValue={speed=>onPatch({speed})}/></label><label className="range-field">{tr("unitLabel")}{unitSelect(p.movementUnit,movementUnit=>onPatch({movementUnit}))}</label></div>
    <label className="range-field">{tr("terrain")}<select value={p.terrain} disabled={!canControl} onChange={e=>onPatch({terrain:Number(e.target.value) as 1|2|3})}>{(dnd?[1,2]:[1,2,3]).map(n=><option key={n} value={n}>{tr("terrain."+n)}</option>)}</select></label>  </>:null:open?<ReachEquipment mode={p.mode} objects={p.reachObjects} library={library} isGm={isGm} canControl={canControl} grid={grid} geometry={geometry} others={others} pending={geometryPending} onChange={onReachChange} onToggleShow={onToggleReach}/>:null}
 </article>;
}
