import {useEffect,useMemo,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {Ruler,Footprints,Crosshair,RefreshCw,X,Plus,Trash2,Target,ArrowRight} from "lucide-react";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {useI18n} from "../../i18n";
import {useRememberedChoice} from "../../shared/hooks/useRememberedUi";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {useObrGridScale} from "./hooks/useObrGridScale";
import {useObrSceneItems} from "./hooks/useObrSceneItems";
import {useRangeContextMenu} from "./hooks/useRangeContextMenu";
import {useRangeState} from "./hooks/useRangeState";
import {createMeasurement} from "./services/rangeGeometry";
import {distanceInUnit,formatDistance,formatNumber,rangeUnits,validDpi,parseGridScale} from "./services/rangeUnits";
import {movementBudget,movementResult} from "./services/rangeMovement";
import type {RangeDistanceUnit,RangeMeasurement,RangeMeasurementMode} from "./rangeTypes";
import {RangePresetManager} from "./components/RangePresetManager";
import {RangeNumberField} from "./components/RangeNumberField";
import "../../shared/styles/coreWorkspace.css";
import "./rangeWorkspace.css";

const VIEWS=["distance","movement","reach"] as const;
type View=typeof VIEWS[number];
export function RangePage({obr}:{obr:ObrReadyState}){
 const {language,t}=useI18n();
 const tr=(key:string)=>t("range."+key);
 const [view,setView]=useRememberedChoice<View>("range/view","distance",VIEWS);
 const grid=useObrGridScale(obr.isReady);
 const scene=useObrSceneItems(obr.isReady);
 const [role,setRole]=useState<"GM"|"PLAYER"|null>(null);
 useEffect(()=>{
   setRole(null);
   if(!obr.isReady)return;
   let active=true,revision=0;
   const off=OBR.player.onChange(p=>{revision++;if(active)setRole(p.role);});
   const initial=revision;
   void OBR.player.getRole().then(r=>{if(active&&initial===revision)setRole(r);}).catch(()=>undefined);
   return()=>{active=false;off();};
 },[obr.isReady]);
 const items=useMemo(()=>scene.items.filter(item=>isSupportedTacticalTokenItem(item)&&(role==="GM"||role==="PLAYER"&&item.visible!==false)).sort((a,b)=>(a.name||a.id).localeCompare(b.name||b.id,language)),[scene.items,role,language]);
 const range=useRangeState(grid,items,scene.itemsReady&&role!==null);
 useRangeContextMenu({isReady:obr.isReady,language,onAddTargets:range.addTargets,onClearTargets:range.clearTargets,onSetOrigin:range.setOrigin});
 const p=range.preferences,unit=p.defaultUnit,moveUnit=p.movementUnit??"grid",speed=p.movementSpeed??6,actions=p.movementActions??1,terrain=p.movementTerrain??1;
 const budget=movementBudget(speed,actions)??0;
 const measurements=useMemo(()=>view==="movement"&&range.origin?range.targets.map(target=>createMeasurement(range.origin!,target,grid,{...p,measurementMode:"center-to-center"})):range.measurements,[view,range.origin,range.targets,range.measurements,grid,p]);
 const sorted=[...measurements].sort((a,b)=>a.distancePixels-b.distancePixels||a.target.name.localeCompare(b.target.name,language));
 const targets=items.filter(item=>range.targetIds.includes(item.id)&&item.id!==range.originId);
 const selectedOrigin=items.find(item=>item.id===range.originId);
 const ready=scene.itemsReady&&role!==null;
 const fmt=(n:number,u:RangeDistanceUnit)=>formatNumber(n,language)+" "+tr("unitShort."+u);
 const unitSelect=(value:RangeDistanceUnit,change:(u:RangeDistanceUnit)=>void,label:string)=><label className="range-field">{label}<select value={value} onChange={e=>change(e.target.value as RangeDistanceUnit)}>{rangeUnits.map(u=><option key={u} value={u}>{tr("unit."+u)}</option>)}</select></label>;
 const countIn=sorted.filter(m=>m.status==="in-range").length;
 const countOut=sorted.filter(m=>m.status==="out-of-range").length;
 const countUnknown=sorted.length-countIn-countOut;
 const reachPreset=p.presets.find(pr=>pr.id===p.selectedPresetId);
 const tabs=[{id:"distance",Icon:Ruler},{id:"movement",Icon:Footprints},{id:"reach",Icon:Crosshair}] as const;
 function renderMeasurement(m:RangeMeasurement){
   const movement=view==="movement"?movementResult(m,moveUnit,speed,actions,terrain):undefined;
   const status=view==="movement"?(movement?(movement.reachable?"in-range":"out-of-range"):"unknown"):m.status;
   return <article className="range-result" key={m.id}>
     <div className="range-result-main"><Target size={17} aria-hidden="true"/><div className="range-result-name"><strong>{m.target.name}</strong>{m.usedCenterFallback?<small>{tr("fallback")}</small>:null}</div><strong className="range-result-value">{formatDistance(m,view==="movement"?moveUnit:unit,language)}</strong><button className="range-icon" type="button" aria-label={tr("removeTarget")+" "+m.target.name} onClick={()=>range.removeTarget(m.target.itemId)}><X size={15}/></button></div>
     {view==="distance"?<div className="range-equivalents">{rangeUnits.filter(u=>u!==unit&&distanceInUnit(m,u)!==undefined).map(u=><span key={u}>{formatDistance(m,u,language)}</span>)}</div>:<div className="range-result-detail">
       <span className="range-status" data-status={status}>{tr((view==="movement"?"moveStatus.":"reachStatus.")+status)}</span>
       {movement?<><span>{tr("cost")}: {fmt(movement.cost,moveUnit)}</span><span>{movement.remaining>=-1e-8?tr("remaining"):tr("missing")}: {fmt(Math.abs(movement.remaining),moveUnit)}</span>{movement.requiredActions!==undefined?<span>{tr("requiredActions")}: {movement.requiredActions}</span>:null}</>:null}
     </div>}
     {movement?<div className="range-meter" role="progressbar" aria-label={tr("cost")} aria-valuenow={budget>0?Math.min(100,Math.round(movement.cost/budget*100)):movement.cost>0?100:0} aria-valuemin={0} aria-valuemax={100} data-status={status}><span style={{width:(budget>0?Math.min(100,movement.cost/budget*100):movement.cost>0?100:0)+"%"}}/></div>:null}
   </article>;
 }
 return <div className="core-ws range-ws" data-ui-scroll-view={view}>
   <header className="core-ws-heading"><div><h1>{tr("title")}</h1><p>{tr("subtitle")}</p></div><Ruler size={21}/></header>
   <nav className="core-ws-tabs" aria-label={tr("sections")}>{tabs.map(({id,Icon})=><button type="button" key={id} aria-pressed={view===id} onClick={()=>setView(id)}><Icon size={15}/>{tr("tab."+id)}</button>)}</nav>
   <section className="core-ws-surface range-selection">
     <div className="range-section-head"><h2><Target size={15}/>{tr("selection")}</h2><button className="range-icon" type="button" disabled={!obr.isReady} onClick={scene.refreshItems} title={tr("refresh")} aria-label={tr("refresh")}><RefreshCw size={15}/></button></div>
     <div className="range-selection-row"><label className="range-field">{tr("origin")}<select disabled={!ready} value={selectedOrigin?.id??""} onChange={e=>range.selectOrigin(e.target.value)}><option value="">{tr("chooseOrigin")}</option>{items.map(item=><option key={item.id} value={item.id}>{item.name||item.id}</option>)}</select></label><button className="range-icon" type="button" disabled={!range.originId} onClick={range.clearOrigin} aria-label={tr("clearOrigin")}><X size={15}/></button></div>
     <div className="range-selection-row"><label className="range-field">{tr("targets")} ({targets.length})<select disabled={!ready||targets.length>=64} value="" onChange={e=>{if(e.target.value)range.addTargetId(e.target.value);}}><option value="">{tr("addTarget")}</option>{items.filter(item=>item.id!==range.originId&&!range.targetIds.includes(item.id)).map(item=><option key={item.id} value={item.id}>{item.name||item.id}</option>)}</select></label><button className="range-icon" type="button" disabled={!range.targetIds.length} onClick={range.clearTargets} aria-label={tr("clearTargets")} title={tr("clearTargets")}><Trash2 size={15}/></button></div>
     <p>{tr("selectionHelp")}</p>
     <div className="range-grid-meta"><span>{tr("grid")}: {validDpi(grid.dpi)?formatNumber(grid.dpi,language)+" px":"—"}</span><span>{tr("scale")}: {grid.rawScale||"—"}</span>{ready&&(!validDpi(grid.dpi)||parseGridScale(grid.rawScale).unit==="unknown")?<span className="range-warning">{tr("gridUnknown")}</span>:null}</div>
   </section>
   {!ready?<p role="status">{tr(obr.isReady?"loading":"offline")}</p>:null}
   {view==="movement"?<section className="core-ws-surface">
     <h2><Footprints size={15}/>{tr("movementSettings")}</h2>
     <div className="range-fields"><label className="range-field">{tr("speed")}<RangeNumberField value={speed} onValue={value=>range.updatePreferences({movementSpeed:value})}/></label>{unitSelect(moveUnit,movementUnit=>range.updatePreferences({movementUnit}),tr("unitLabel"))}</div>
     <div className="range-fields"><label className="range-field">{tr("actions")}<select value={actions} onChange={e=>range.updatePreferences({movementActions:Number(e.target.value)})}>{[1,2,3].map(n=><option key={n} value={n}>{n}</option>)}</select></label><label className="range-field">{tr("terrain")}<select value={terrain} onChange={e=>range.updatePreferences({movementTerrain:Number(e.target.value) as 1|2|3})}>{[1,2,3].map(n=><option key={n} value={n}>{tr("terrain."+n)}</option>)}</select></label></div>
     <div className="range-budget"><span>{tr("budget")}</span><strong>{fmt(budget,moveUnit)}</strong><small>{tr("effective")}: {fmt(budget/terrain,moveUnit)}</small></div>
     <p>{tr("movementHelp")}</p>
   </section>:<section className="core-ws-surface">
     <h2><Ruler size={15}/>{tr("measurementSettings")}</h2>
     <div className="range-fields"><label className="range-field">{tr("mode")}<select value={p.measurementMode} onChange={e=>range.setMeasurementMode(e.target.value as RangeMeasurementMode)}><option value="center-to-center">{tr("center")}</option><option value="edge-to-edge">{tr("edge")}</option></select></label>{unitSelect(unit,range.setDefaultUnit,tr("unitLabel"))}</div>
     <p>{tr(p.measurementMode==="edge-to-edge"?"edgeHelp":"centerHelp")}</p>
     {view==="reach"?<><div className="range-fields"><label className="range-field">{tr("preset")}<select value={p.rangeOverride!==undefined?"custom":p.selectedPresetId??""} onChange={e=>e.target.value==="custom"?range.updatePreferences({rangeOverride:reachPreset?.value??6,rangeOverrideUnit:reachPreset?.unit??unit}):range.setSelectedPresetId(e.target.value)}>{p.presets.map(pr=><option key={pr.id} value={pr.id}>{pr.isDefault?tr("preset."+pr.id):pr.name} · {fmt(pr.value,pr.unit)}</option>)}<option value="custom">{tr("customRange")}</option></select></label></div>
       {p.rangeOverride!==undefined?<div className="range-fields"><label className="range-field">{tr("rangeValue")}<RangeNumberField value={p.rangeOverride} onValue={value=>range.updatePreferences({rangeOverride:value})}/></label>{unitSelect(p.rangeOverrideUnit??unit,rangeOverrideUnit=>range.updatePreferences({rangeOverrideUnit}),tr("unitLabel"))}</div>:null}
       <p>{tr("reachHelp")}</p></>:null}
   </section>}
   <section className="core-ws-section">
     <div className="range-section-head"><h2>{tr("results")}</h2><span className="core-ws-meta">{tr("nearestFirst")}</span></div>
     {view==="reach"&&sorted.length&&!range.resolving?<div className="range-counts"><div data-status="in-range"><strong>{countIn}</strong><span>{tr("reachStatus.in-range")}</span></div><div data-status="out-of-range"><strong>{countOut}</strong><span>{tr("reachStatus.out-of-range")}</span></div><div data-status="unknown"><strong>{countUnknown}</strong><span>{tr("reachStatus.unknown")}</span></div></div>:null}
     {range.resolving?<p role="status">{tr("calculating")}</p>:sorted.length?sorted.map(renderMeasurement):<div className="core-ws-surface"><p>{tr(!selectedOrigin?"noOrigin":targets.length?"noMeasurements":"noTargets")}</p>{targets.map(item=><div className="range-section-head" key={item.id}><span>{item.name||item.id}</span><button className="range-icon" type="button" onClick={()=>range.removeTarget(item.id)} aria-label={tr("removeTarget")}><X size={15}/></button></div>)}</div>}
   </section>
   {view==="reach"?<RangePresetManager presets={p.presets} onAdd={range.addPreset} onRemove={range.removePreset} onReset={range.resetPresets}/>:null}
 </div>;
}
