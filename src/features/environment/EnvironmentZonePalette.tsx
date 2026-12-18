import {useEffect,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {Check,MousePointer2,Eye} from "lucide-react";
import {useI18n} from "../../i18n";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {ZONE_PALETTE,ZONE_TOOL_ID,paletteModeOf,paletteModeAvailable,paletteModeHelp,zoneModeLabel,type ZonePaletteMode} from "./zonePaletteModel";
import {MAX_FLUID_FEATURES} from "./fluidFeatureModel";
import {MAX_FLOW_SEGMENTS} from "./fluidFlowModel";
import {MAX_FLOW_BRANCHES,MAX_NETWORK_SEGMENTS} from "./fluidNetworkModel";
import type {ZoneToolSettings} from "./zoneToolSettings";
import type {ZoneScene} from "./zoneModel";
type Props={state:ZoneScene;tool:ZoneToolSettings;busy:boolean;change:(change:Partial<ZoneToolSettings>)=>void;activate:(mode:ZonePaletteMode)=>void;play:()=>void};
export function EnvironmentZonePalette({state,tool,busy,change,activate,play}:Props){
 const {t}=useI18n(),tr=(k:string)=>t("environment.zones."+k);
 const [active,setActive]=useState<ZonePaletteMode|undefined>();
 useEffect(()=>{
  let live=true,revision=0;
  const refresh=()=>{
   const ticket=++revision;
   void Promise.all([OBR.tool.getActiveTool(),OBR.tool.getActiveToolMode()]).then(([tool,mode])=>{
    if(live&&ticket===revision)setActive(tool===ZONE_TOOL_ID?paletteModeOf(mode):undefined);
   }).catch(()=>{if(live&&ticket===revision)setActive(undefined);});
  };
  const offTool=OBR.tool.onToolChange(refresh),offMode=OBR.tool.onToolModeChange(refresh);
  refresh();return()=>{live=false;offTool();offMode();};
 },[]);
 const zone=state.zones.find(z=>z.id===tool.target),available=(m:ZonePaletteMode)=>paletteModeAvailable(m,tool.target,zone);
 return <div className="env-item env-zone-palette">
  <h3><MousePointer2 size={17} aria-hidden="true"/>{tr("paletteTitle")}</h3>
  <button type="button" className="env-primary env-zone-play" disabled={busy} onClick={play}><Eye size={18}/>{tr("playView")}</button>
  <small>{tr(active?"editingViewHelp":"playViewHelp")}</small>
  <label>{tr("drawTarget")}<select disabled={busy} value={tool.target} onChange={e=>change({target:e.target.value,erase:false})}>
   <option value="">{tr("newZone")}</option>{state.zones.map(z=><option key={z.id} value={z.id}>{z.name}</option>)}
   {tool.target&&!zone&&<option value={tool.target}>{tr("missingTarget")}</option>}
  </select></label>
  <p>{tr("paletteHelp")}</p>
  {ZONE_PALETTE.map(group=>{
   const enabled=group.modes.some(available);
   return <div key={group.id} className="env-zone-palette-group" data-group={group.id}>
    <strong>{tr("palette."+group.id)}</strong>
    {group.id==="fluids"&&zone?.fx&&<small>{tr("paletteFeatures")} : {zone.fx.features?.length??0}/{MAX_FLUID_FEATURES}</small>}
    {group.id==="flow"&&zone?.fx?.flow&&<><small>{tr("paletteSegments")} : {zone.fx.flow.speeds.length}/{MAX_FLOW_SEGMENTS}</small><small>{tr("paletteBranches")} : {zone.fx.branches?.length??0}/{MAX_FLOW_BRANCHES} · {zone.fx.flow.speeds.length+(zone.fx.branches??[]).reduce((n,b)=>n+b.speeds.length,0)}/{MAX_NETWORK_SEGMENTS} {tr("paletteSegments")}</small></>}
    {!enabled&&<small>{tr(group.id==="fluids"?"paletteFluidUnavailable":group.id==="flow"?"flowUnavailable":"missingTarget")}</small>}
    <div className="env-zone-palette-grid">{group.modes.map(mode=><button key={mode} type="button" disabled={busy||!available(mode)} aria-pressed={active===mode} title={tr(zoneModeLabel(mode))} onClick={()=>activate(mode)}>
     <img src={new URL("environment-zone-"+mode+".svg",window.location.href).href} alt="" width={24} height={24}/>
     <span>{tr(zoneModeLabel(mode))}</span>{active===mode&&<Check size={14} className="env-tile-check" aria-hidden="true"/>}
    </button>)}</div>
   </div>;
  })}
  {active&&<div className="env-zone-palette-hint" role="status"><strong>{tr("paletteActive")} : {tr(zoneModeLabel(active))}</strong><small>{tr(paletteModeHelp(active))}</small>{!available(active)&&<small>{tr("paletteUnavailable")}</small>}{active==="flow-draw"&&zone?.fx?.flow&&<small>{tr("flowReplace")}</small>}</div>}
  <EnvironmentDisclosure label={tr("paletteOptions")}>
   <label><input type="checkbox" checked={tool.erase} disabled={busy||!zone} onChange={e=>change({erase:e.target.checked})}/>{tr("paletteEraseShapes")}</label>
   <label>{tr("brushRadius")} ({tool.radius} {t("environment.lights.grid")})<input type="range" min={.1} max={4} step={.1} disabled={busy} value={tool.radius} onChange={e=>change({radius:e.target.valueAsNumber})}/></label>
   <small>{tr("paletteHistory")}</small>
  </EnvironmentDisclosure>
 </div>;
}
