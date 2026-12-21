import {EnvironmentMapAlignment} from "./EnvironmentMapAlignment";
import {useEnvironmentDraft} from "./EnvironmentDraftGuard";
import {EnvironmentZonePalette} from "./EnvironmentZonePalette";
import {ZONE_TOOL_ID,ZONE_PLAY_MODE,zoneModeId,paletteModeAvailable,type ZonePaletteMode} from "./zonePaletteModel";
import {EnvironmentFluidFeatures} from "./EnvironmentFluidFeatures";
import {EnvironmentFlowBranches} from "./EnvironmentFlowBranches";
import {EnvironmentFlowWidthPreview} from "./EnvironmentFlowWidthPreview";
import {EditorTabs,EditorGroup,EditorActions} from "./EnvironmentEditorUi";
import {EnvironmentWeatherPicker} from "./EnvironmentWeatherPicker";
import {EnvironmentWeatherEffectEditor} from "./EnvironmentWeatherEffectEditor";
import {emptyWeather,WEATHER_KINDS,MAX_EFFECTS,type WeatherScene} from "./weatherSceneModel";
import {keepOverrides} from "./weatherEffectSettings";
import {localWeatherGroups,MAX_LOCAL_WEATHER_GROUPS,zoneWeatherProfile} from "./zoneWeatherModel";
import {readZoneTool,writeZoneTool,defaultZoneTool,type ZoneToolSettings} from "./zoneToolSettings";
import {zoneOperations,zoneCost,MAX_ZONE_SEGMENTS} from "./zoneModel";
import {Layers,Pencil,Trash2,ArrowUp,ArrowDown,Save,X,MousePointer2} from "lucide-react";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneMetadata,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {ZONE_SCENE_KEY,LOCAL_ZONE_OUTLINES,emptyZones,parseZones,parseZone,moveZone,type ZoneScene,type EnvironmentZone,type ZoneWeather,type ZoneLight,type ZoneRuleLight,type ZoneDarkness} from "./zoneModel";
import {defaultZoneFx,FLUID_KINDS,FILTER_KINDS,isLiquid,isWeatherWater,supportsFlow,surfaceDefaults,defaultFluidShore,type FluidSurface,type FluidShore,type FluidAppearance,type ZoneFx} from "./environmentFxModel";
import {EnvironmentColorGradeEditor} from "./EnvironmentColorGradeEditor";
import {defaultColorGrade} from "./colorGradeModel";
import {ATMOSPHERE_KINDS,defaultAtmosphere,ATMOSPHERE_PRESETS,type AtmosphereKind} from "./atmosphereModel";
import {FLUID_PRESETS,applyFluidPreset,defaultFluidAppearance} from "./fluidPresets";
import {flowFromBrush,reverseFlow,parseFlowPath,setFlowVertexWidth,type FlowPath} from "./fluidFlowModel";
import {changeMainFlow} from "./flowMapToolModel";
import {writeZones} from "./zoneSceneService";
import {requestRenderRefresh} from "./environmentLocalSafety";
const ZONE_EDITOR_TABS=["general","zoneWeather","zoneLighting","effects","geometry"] as const;
export function EnvironmentZonesPanel({obr}:{obr:ObrReadyState}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.zones."+key);
 const [state,setState]=useState<ZoneScene>(emptyZones),[draft,setDraft]=useState<EnvironmentZone|null>(null);
 const [editorTab,setEditorTab]=useState<typeof ZONE_EDITOR_TABS[number]>("general");
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
 const [outlines,setOutlines]=useState(()=>localStorage.getItem(LOCAL_ZONE_OUTLINES)==="1");
 const [tool,setTool]=useState<ZoneToolSettings>(defaultZoneTool),[operation,setOperation]=useState(0);
 const generation=useRef(0),saved=useRef(""),editBase=useRef<EnvironmentZone|null>(null),paletteRef=useRef<HTMLDivElement>(null),activation=useRef(0);
 const [activating,setActivating]=useState(false);
 useEffect(()=>{
  if(!obr.isAvailable||!obr.isReady)return;
  let active=true,revision=0;
  const refresh=async()=>{
   const ticket=++revision,scene=generation.current;
   try{
    const ok=await OBR.scene.isReady();if(!active||ticket!==revision||scene!==generation.current)return;
    setReady(ok);if(!ok)return;
    setTool(readZoneTool(OBR.room.id));
    const meta=await OBR.scene.getMetadata();if(!active||ticket!==revision||scene!==generation.current)return;
    const next=parseZones(meta[ZONE_SCENE_KEY]),sig=JSON.stringify(next);
    if(sig!==saved.current){saved.current=sig;setState(next);}
   }catch{if(active)setStatus("failed");}
  };
  const offReady=subscribeSceneReady(()=>{generation.current++;activation.current++;setActivating(false);saved.current="";setReady(false);setState(emptyZones());editBase.current=null;setDraft(null);setStatus("");void refresh();});
  const offMeta=subscribeSceneMetadata(()=>void refresh());
  void refresh();return()=>{active=false;generation.current++;offReady();offMeta();};
 },[obr.isAvailable,obr.isReady]);
 const save=async(change:(old:ZoneScene)=>ZoneScene|null)=>{
  if(!ready||busy)return;
  const scene=generation.current,room=OBR.room.id,current=()=>scene===generation.current&&room===OBR.room.id;
  setBusy(true);setStatus("");
  try{
   const next=await writeZones(current,change);
   if(current()){if(next){setState(next);saved.current=JSON.stringify(next);editBase.current=null;setDraft(null);setStatus("save");}else setStatus("conflict");}
  }catch{if(current())setStatus("failed");}finally{setBusy(false);}
 };
 const patch=(change:Partial<EnvironmentZone>)=>setDraft(old=>old?{...old,...change}:null);
 const patchWeather=(change:Partial<WeatherScene>)=>setDraft(old=>old?{...old,weatherProfile:{...zoneWeatherProfile(old),...change}}:null);
 const patchFx=(change:Partial<ZoneFx>)=>setDraft(old=>old?{...old,fx:{...defaultZoneFx(),...old.fx,...change}}:null);
 const patchMain=(flow:FlowPath,reverse=false)=>{
  if(!draft)return;const change=changeMainFlow({...draft,enabled:true},flow,reverse);
  if(!change){setStatus("branchInvalid");return;}
  setStatus("");patchFx(change);
 };
 const patchSurface=(change:Partial<FluidSurface>)=>setDraft(old=>old?.fx&&isLiquid(old.fx.fluid)?{...old,fx:{...old.fx,surface:{...(old.fx.surface??surfaceDefaults(old.fx.fluid)),...change}}}:old);
 const patchShore=(change:Partial<FluidShore>)=>setDraft(old=>old?.fx?.shore?{...old,fx:{...old.fx,shore:{...old.fx.shore,...change}}}:old);
 const patchAppearance=(change:Partial<FluidAppearance>)=>setDraft(old=>old?.fx?.appearance?{...old,fx:{...old.fx,appearance:{...old.fx.appearance,...change}}}:old);
 const fxLabel=(key:string)=>t("environment.fx."+key);
 const commit=()=>{
  const edited=parseZone(draft);if(!edited){setStatus("failed");return;}
  const candidate=state.zones.map(z=>z.id===edited.id?edited:z);if(localWeatherGroups(candidate).length>MAX_LOCAL_WEATHER_GROUPS){setStatus("weatherBudget");return;}
  const original=editBase.current;if(!original||original.id!==edited.id){setStatus("conflict");return;}
  void save(old=>old.zones.some(z=>z.id===edited.id&&JSON.stringify(z)===JSON.stringify(original))?{...old,zones:old.zones.map(z=>z.id===edited.id?edited:z)}:null);
 };
 const changeTool=(change:Partial<ZoneToolSettings>)=>{try{const next={...tool,...change};if(!next.target)next.erase=false;writeZoneTool(OBR.room.id,next);setTool(next);}catch{setStatus("failed");}};
 const openTool=async(mode:ZonePaletteMode)=>{
  if(!ready||busy||activating||!paletteModeAvailable(mode,tool.target,state.zones.find(z=>z.id===tool.target)))return;
  const ticket=++activation.current,scene=generation.current,room=OBR.room.id,current=()=>ticket===activation.current&&scene===generation.current&&room===OBR.room.id;
  setActivating(true);setStatus("");
  try{
   if(await OBR.player.getRole()!=="GM"||!current())return;
   const next={...tool,erase:mode==="erase"?false:mode==="rect"||mode==="circle"||mode==="poly"||mode==="brush"?!!tool.target&&tool.erase:false};
   // Always save the target first; avoid redundant storage events when switching modes.
   if(JSON.stringify(readZoneTool(room))!==JSON.stringify(next))writeZoneTool(room,next);
   setTool(next);
   if(await OBR.tool.getActiveTool()!==ZONE_TOOL_ID){if(!current())return;await OBR.tool.activateTool(ZONE_TOOL_ID);}
   if(!current())return;await OBR.tool.activateMode(ZONE_TOOL_ID,zoneModeId(mode));
  }catch{if(current())setStatus("failed");}finally{if(current())setActivating(false);}
 };
 const playView=async()=>{
  if(!ready||busy||activating)return;
  const ticket=++activation.current,scene=generation.current,room=OBR.room.id,current=()=>ticket===activation.current&&scene===generation.current&&room===OBR.room.id;
  setActivating(true);setStatus("");
  try{
   if(await OBR.player.getRole()!=="GM"||!current())return;
   if(await OBR.tool.getActiveTool()===ZONE_TOOL_ID){if(!current())return;await OBR.tool.activateMode(ZONE_TOOL_ID,ZONE_PLAY_MODE);}
   if(!current())return;
   // Reconcile local rendering independently of the editor controls.
   if(!requestRenderRefresh(room))throw Error("refresh");
   setStatus("playViewReady");
  }catch{if(current())setStatus("failed");}finally{if(current())setActivating(false);}
 };
 const chooseZone=(id:string)=>{changeTool({target:id,erase:false});paletteRef.current?.scrollIntoView({block:"start"});};
 const toggleOutline=(checked:boolean)=>{try{localStorage.setItem(LOCAL_ZONE_OUTLINES,checked?"1":"0");setOutlines(checked);}catch{setStatus("failed");}};
 const dirty=!!draft&&!!editBase.current&&JSON.stringify(draft)!==JSON.stringify(editBase.current);
 useEnvironmentDraft(dirty,busy||activating);
 const cancelEdit=()=>{if(busy||dirty&&!window.confirm(t("environment.ui.discardNavigation")))return;editBase.current=null;setDraft(null);};
 return <section className="core-ws-surface core-ws-section">
  <h2><Layers size={19} aria-hidden="true"/>{tr("title")}</h2>
  {!draft&&<p>{tr("help")}</p>}
  {!draft&&<label><input type="checkbox" checked={outlines} onChange={event=>toggleOutline(event.target.checked)}/> {tr("editingBounds")}</label>}
  {!ready?<p role="status">{t("environment.render.noScene")}</p>:<>
   {!draft&&<><div ref={paletteRef}><EnvironmentZonePalette state={state} tool={tool} busy={busy||activating} change={changeTool} activate={mode=>void openTool(mode)} play={()=>void playView()}/></div>
   <EnvironmentDisclosure label={t("environment.ui.details")}><small>{tr("weatherGroups")} : {localWeatherGroups(state.zones).length}/{MAX_LOCAL_WEATHER_GROUPS}</small></EnvironmentDisclosure>
   {!state.zones.length&&<p>{tr("empty")}</p>}</>}
   {draft&&!state.zones.some(z=>z.id===draft.id)&&<div className="env-item"><p role="status">{tr("conflict")}</p><button type="button" onClick={cancelEdit}>{t("environment.editor.back")}</button></div>}
   {state.zones.map((zone,i)=>draft&&draft.id!==zone.id?null:<div key={zone.id} className="env-item" data-editing={draft?.id===zone.id}>
    <div className="env-item-heading"><strong><Layers size={17} aria-hidden="true"/>{i+1}. {zone.name}</strong><small>{tr(zone.weather)} · {tr(zone.light)}{zone.enabled?"":" · "+t("environment.solar.off")}{zone.darkness==="block"?" · "+tr("magicBlock"):zone.darkness==="clear"?" · "+tr("magicClear"):""}{zone.fx?.fluid&&zone.fx.fluid!=="none"?" · "+fxLabel(zone.fx.fluid):""}{zone.fx?.filter&&zone.fx.filter!=="none"?" · "+fxLabel(zone.fx.filter):""}</small></div>
    {draft?.id===zone.id?<>
     <EditorTabs items={ZONE_EDITOR_TABS} value={editorTab} onChange={setEditorTab}/>
     <EditorGroup show={editorTab==="general"}>
     <label>{tr("name")} <input value={draft.name} maxLength={80} onChange={e=>patch({name:e.target.value})}/></label>
     <label><input type="checkbox" checked={draft.enabled} onChange={e=>patch({enabled:e.target.checked})}/> {tr("enabled")}</label>
     <label>{tr("feather")} <input type="number" min={0} max={200} step={1} value={Number.isFinite(draft.feather)?draft.feather:""} onChange={e=>patch({feather:e.target.valueAsNumber})}/></label>
     </EditorGroup>
     <EditorGroup show={editorTab==="zoneWeather"}>
     <label>{tr("weather")} <select value={draft.weather} onChange={e=>{const weather=e.target.value as ZoneWeather;patch({weather,weatherProfile:weather==="custom"?zoneWeatherProfile(draft):undefined});}}>{(["inherit","none","rain","snow","fog","custom"] as const).map(x=><option key={x} value={x}>{tr(x)}</option>)}</select></label>
     {draft.weather==="custom"&&draft.weatherProfile&&<EnvironmentDisclosure label={tr("customWeather")}>
      <EnvironmentWeatherPicker kinds={draft.weatherProfile.kinds} disabled={busy} onToggle={kind=>{const old=draft.weatherProfile!,kinds=old.kinds.includes(kind)?old.kinds.filter(k=>k!==kind):[...old.kinds,kind];patchWeather({kinds,levels:undefined,effects:keepOverrides(old.effects,kinds)});}}/>
      <label>{t("environment.weatherAdvanced.style")}<select value={draft.weatherProfile.style??"realistic"} onChange={e=>patchWeather({style:e.target.value as WeatherScene["style"]})}><option value="realistic">{t("environment.weatherAdvanced.realistic")}</option><option value="cartoon">{t("environment.weatherAdvanced.cartoon")}</option></select></label>
      {draft.weatherProfile.kinds.map(kind=><EnvironmentWeatherEffectEditor key={kind} kind={kind} settings={draft.weatherProfile!.effects?.[kind]} intensity={draft.weatherProfile!.levels?.[kind]??draft.weatherProfile!.intensity} disabled={busy} onChange={settings=>{const effects={...draft.weatherProfile!.effects,[kind]:settings};if(!Object.keys(settings).length)delete effects[kind];patchWeather({effects:Object.keys(effects).length?effects:undefined});}}/>)}
      <small>{tr("weatherGroupHelp")}</small>
     </EnvironmentDisclosure>}
     </EditorGroup>
     <EditorGroup show={editorTab==="zoneLighting"}>
     <label>{tr("light")} <select value={draft.light} onChange={e=>patch({light:e.target.value as ZoneLight})}>{(["inherit","neutral","dim","dark"] as const).map(x=><option key={x} value={x}>{tr(x)}</option>)}</select></label>
     <EnvironmentDisclosure label={t("environment.ui.zoneRules")}>
     <small>{t("vision.ui.zoneRulesHelp")}</small>
     <label>{tr("ruleLight")} <select value={draft.ruleLight??"inherit"} onChange={e=>patch({ruleLight:e.target.value as ZoneRuleLight})}>{(["inherit","bright","dim","dark"] as const).map(x=><option key={x} value={x}>{x==="inherit"?tr(x):t("environment.light."+x)}</option>)}</select></label>
     <label>{tr("magicDarkness")} <select value={draft.darkness??"inherit"} onChange={e=>patch({darkness:e.target.value==="inherit"?undefined:e.target.value as ZoneDarkness})}><option value="inherit">{tr("inherit")}</option><option value="block">{tr("magicBlock")}</option><option value="clear">{tr("magicClear")}</option></select></label>
     <small>{tr("magicHelp")}</small>
     </EnvironmentDisclosure>
     <EnvironmentDisclosure label={t("environment.grade.zoneTitle")}>
      <label><input type="checkbox" checked={!!draft.colorGrade} onChange={e=>patch({colorGrade:e.target.checked?defaultColorGrade():undefined})}/> {t("environment.grade.enable")}</label>
      {draft.colorGrade&&<EnvironmentColorGradeEditor grade={draft.colorGrade} scope="zone" onChange={colorGrade=>patch({colorGrade})} disabled={busy}/>}
      <small>{t("environment.grade.zoneHelp")}</small>
     </EnvironmentDisclosure>
     </EditorGroup>
     <EditorGroup show={editorTab==="effects"}>
     <label>{fxLabel("fluidPreset")} <select value="" disabled={busy} onChange={e=>{const fx=applyFluidPreset(draft.fx,e.target.value);if(fx)patch({fx});}}><option value="">{fxLabel("chooseFluidPreset")}</option>{FLUID_PRESETS.map(p=><option key={p.id} value={p.id}>{fxLabel("preset."+p.id)}</option>)}</select></label>
     <label>{fxLabel("fluid")} <select value={draft.fx?.fluid??"none"} onChange={e=>{const fluid=e.target.value as ZoneFx["fluid"];patchFx({fluid,surface:undefined,weatherResponse:undefined,flow:undefined,branches:undefined,features:isLiquid(fluid)?draft.fx?.features:undefined,shore:undefined,appearance:undefined});}}>{FLUID_KINDS.map(k=><option key={k} value={k}>{fxLabel(k)}</option>)}</select></label>
     <label>{fxLabel("filter")} <select value={draft.fx?.filter??"none"} onChange={e=>{const filter=e.target.value as ZoneFx["filter"];patchFx({filter,filterStyle:filter==="custom"?{color:"#7090b0",opacity:30}:undefined});}}>{FILTER_KINDS.map(k=><option key={k} value={k}>{fxLabel(k)}</option>)}</select></label>
     {draft.fx?.filterStyle&&<><label>{fxLabel("filterColor")} <input type="color" value={draft.fx.filterStyle.color} onChange={e=>patchFx({filterStyle:{...draft.fx!.filterStyle!,color:e.target.value}})}/></label><label>{fxLabel("filterOpacity")} <input type="range" min={0} max={100} step={5} value={draft.fx.filterStyle.opacity} onChange={e=>patchFx({filterStyle:{...draft.fx!.filterStyle!,opacity:e.target.valueAsNumber}})}/> {draft.fx.filterStyle.opacity}%</label></>}
     <EnvironmentDisclosure label={fxLabel("atmosphereTitle")}>
      <label>{fxLabel("atmospherePreset")} <select value="" onChange={e=>{const p=ATMOSPHERE_PRESETS.find(p=>p.id===e.target.value);if(p)patchFx({atmosphere:{...p.atmosphere}});}}><option value="">{fxLabel("chooseFluidPreset")}</option>{ATMOSPHERE_PRESETS.map(p=><option key={p.id} value={p.id}>{fxLabel("atmospherePreset."+p.id)}</option>)}</select></label>
      <label>{fxLabel("atmosphereKind")} <select value={draft.fx?.atmosphere?.kind??""} onChange={e=>patchFx({atmosphere:e.target.value?defaultAtmosphere(e.target.value as AtmosphereKind):undefined})}><option value="">{fxLabel("none")}</option>{ATMOSPHERE_KINDS.map(k=><option key={k} value={k}>{fxLabel("atmosphere."+k)}</option>)}</select></label>
      {draft.fx?.atmosphere&&<>
       <label>{fxLabel("atmosphereColor")} <input type="color" value={draft.fx.atmosphere.color} onChange={e=>patchFx({atmosphere:{...draft.fx!.atmosphere!,color:e.target.value}})}/></label>
       {(["opacity","speed","scale"] as const).map(key=><label key={key}>{fxLabel("atmosphere."+key)} <input type="range" min={key==="scale"?25:0} max={key==="scale"?300:key==="opacity"?60:100} step={5} value={draft.fx!.atmosphere![key]} onChange={e=>patchFx({atmosphere:{...draft.fx!.atmosphere!,[key]:e.target.valueAsNumber}})}/> {draft.fx!.atmosphere![key]}%</label>)}
      </>}
      <small>{fxLabel("atmosphereHelp")}</small>
     </EnvironmentDisclosure>
     {draft.fx&&(draft.fx.fluid!=="none"||draft.fx.filter!=="none"||!!draft.fx.atmosphere)&&<>
      <label>{fxLabel("intensity")} <input type="range" min={0} max={100} value={draft.fx.intensity} onChange={e=>patchFx({intensity:e.target.valueAsNumber})}/> {draft.fx.intensity}%</label>
      {draft.fx.fluid!=="none"&&<><label>{fxLabel("speed")} <input type="range" min={0} max={200} value={draft.fx.speed} onChange={e=>patchFx({speed:e.target.valueAsNumber})}/> {draft.fx.speed}%</label>
      <label>{fxLabel("direction")} <input type="number" min={0} max={359} step={1} value={Number.isFinite(draft.fx.direction)?draft.fx.direction:""} onChange={e=>patchFx({direction:e.target.valueAsNumber})}/></label>
      {draft.fx.fluid==="smoke"&&<EnvironmentDisclosure label={fxLabel("smokeMotionTitle")}>
       <small>{fxLabel("smokeMotionHelp")}</small>
       <label><input type="checkbox" checked={!!draft.fx.weatherResponse} onChange={e=>patchFx({weatherResponse:e.target.checked?100:undefined})}/> {fxLabel("smokeWindFollow")}</label>
       {!!draft.fx.weatherResponse&&<label>{fxLabel("weatherResponse")} <input type="range" min={5} max={100} step={5} value={draft.fx.weatherResponse} onChange={e=>patchFx({weatherResponse:e.target.valueAsNumber})}/> {draft.fx.weatherResponse}%</label>}
       {!!draft.fx.weatherResponse&&draft.weather==="none"&&<p role="status" className="core-ws-muted">{fxLabel("weatherSheltered")}</p>}
      </EnvironmentDisclosure>}
      {isLiquid(draft.fx.fluid)&&<EnvironmentDisclosure label={t("environment.fluidFeature.title")}><EnvironmentFluidFeatures shape={draft.shape} features={draft.fx.features??[]} flow={draft.fx.flow} direction={draft.fx.direction} onChange={features=>patchFx({features})} disabled={busy}/></EnvironmentDisclosure>}
      {isLiquid(draft.fx.fluid)&&<EnvironmentDisclosure label={fxLabel("surfaceAdvanced")}>
       <p>{fxLabel(draft.fx.fluid==="lava"?"lavaSurfaceHelp":draft.fx.fluid==="magicFluid"?"magicSurfaceHelp":"surfaceHelp")}</p>
       {isWeatherWater(draft.fx.fluid)&&<><label><input type="checkbox" checked={!!draft.fx.weatherResponse} onChange={e=>patchFx({weatherResponse:e.target.checked?100:undefined})}/> {fxLabel("weatherFollow")}</label>{!!draft.fx.weatherResponse&&<label>{fxLabel("weatherResponse")} <input type="range" min={5} max={100} step={5} value={draft.fx.weatherResponse} onChange={e=>patchFx({weatherResponse:e.target.valueAsNumber})}/> {draft.fx.weatherResponse}%</label>}<small>{fxLabel("weatherFollowHelp")}</small>{!!draft.fx.weatherResponse&&draft.weather==="none"&&<p role="status" className="core-ws-muted">{fxLabel("weatherSheltered")}</p>}</>}
       {draft.fx.fluid!=="ocean"&&draft.fx.fluid!=="magicFluid"&&draft.fx.fluid!=="lava"&&!draft.fx.flow&&!draft.fx.features?.length&&!draft.fx.shore&&!draft.fx.appearance&&<label><input type="checkbox" checked={!!draft.fx.surface} onChange={e=>patchFx({surface:e.target.checked?surfaceDefaults(draft.fx!.fluid):undefined})}/> {fxLabel("surfaceEnable")}</label>}
       {(draft.fx.surface||draft.fx.flow||draft.fx.features?.length||draft.fx.shore||draft.fx.appearance||draft.fx.fluid==="ocean"||draft.fx.fluid==="magicFluid"||draft.fx.fluid==="lava")&&<>
        {(["scale","waves","foam"] as const).map(key=>{const value=(draft.fx!.surface??surfaceDefaults(draft.fx!.fluid))[key];return <label key={key}>{fxLabel(draft.fx!.fluid==="lava"&&key==="foam"?"lavaGlow":draft.fx!.fluid==="lava"&&key==="waves"?"lavaCracks":draft.fx!.fluid==="magicFluid"&&key==="foam"?"magicGlow":draft.fx!.fluid==="magicFluid"&&key==="waves"?"magicTurbulence":"surface."+key)} <input type="range" min={key==="scale"?25:0} max={key==="scale"?300:100} step={5} value={value} onChange={e=>patchSurface({[key]:e.target.valueAsNumber})}/> {value}%</label>;})}
        <button type="button" onClick={()=>patchFx({surface:surfaceDefaults(draft.fx!.fluid)})}>{fxLabel("surfaceReset")}</button>
       </>}
      </EnvironmentDisclosure>}
      {isLiquid(draft.fx.fluid)&&<EnvironmentDisclosure label={fxLabel("appearanceTitle")}>
       <label><input type="checkbox" checked={!!draft.fx.appearance} onChange={e=>patchFx({appearance:e.target.checked?defaultFluidAppearance(draft.fx!.fluid):undefined})}/> {fxLabel("appearanceEnable")}</label>
       {draft.fx.appearance&&<>
        {(["base","highlight","crest"] as const).map(key=><label key={key}>{fxLabel("appearance."+key)} <input type="color" value={draft.fx!.appearance![key]} onChange={e=>patchAppearance({[key]:e.target.value})}/></label>)}
        {(["depth","opacity"] as const).map(key=><label key={key}>{fxLabel("appearance."+key)} <input type="range" min={0} max={100} step={5} value={draft.fx!.appearance![key]} onChange={e=>patchAppearance({[key]:e.target.valueAsNumber})}/> {draft.fx!.appearance![key]}%</label>)}
        <button type="button" onClick={()=>patchFx({appearance:defaultFluidAppearance(draft.fx!.fluid)})}>{fxLabel("appearanceReset")}</button>
       </>}
       <small>{fxLabel("appearanceHelp")}</small>
      </EnvironmentDisclosure>}
      {isLiquid(draft.fx.fluid)&&<EnvironmentDisclosure label={fxLabel("shoreTitle")}>
       <label><input type="checkbox" checked={!!draft.fx.shore} onChange={e=>patchFx({shore:e.target.checked?defaultFluidShore():undefined})}/> {fxLabel("shoreEnable")}</label>
       {draft.fx.shore&&<>
        {(["width","foam","slow"] as const).map(key=><label key={key}>{fxLabel(draft.fx!.fluid==="lava"&&key==="foam"?"lavaCooling":"shore."+key)} <input type="range" min={key==="width"?5:0} max={100} step={5} value={draft.fx!.shore![key]} onChange={e=>patchShore({[key]:e.target.valueAsNumber})}/> {draft.fx!.shore![key]}%</label>)}
        <button type="button" onClick={()=>patchFx({shore:defaultFluidShore()})}>{fxLabel("shoreReset")}</button>
       </>}
       <small>{fxLabel(draft.fx.fluid==="ocean"?"oceanShoreHelp":draft.fx.fluid==="lava"?"lavaShoreHelp":"shoreHelp")}</small>
      </EnvironmentDisclosure>}
      {supportsFlow(draft.fx.fluid)&&<EnvironmentDisclosure label={fxLabel("flowTitle")}>
       <p>{fxLabel("flowHelp")}</p>
       {zoneOperations(draft).map((op,i)=>{
        if(op.erase||op.shape.k!=="brush")return null;
        const flow=flowFromBrush(op.shape.p);if(!flow)return null;
        return <button key={i} type="button" disabled={busy} onClick={()=>patchMain(flow)}>{fxLabel("flowFromBrush")} {i+1}</button>;
       })}
       {draft.fx.flow?<><p>{fxLabel("flowSegments")} : {draft.fx.flow.speeds.length}</p>
        <div className="core-ws-actions"><button type="button" onClick={()=>patchMain(reverseFlow(draft.fx!.flow!),true)}>{fxLabel("flowReverse")}</button><button type="button" onClick={()=>patchFx({flow:undefined,branches:undefined})}>{fxLabel("flowRemove")}</button></div>
        {draft.fx.flow.speeds.map((speed,i)=><label key={i}>{fxLabel("flowSegment")} {i+1} <input type="range" min={25} max={200} step={5} value={speed} onChange={e=>patchMain({...draft.fx!.flow!,speeds:draft.fx!.flow!.speeds.map((s,j)=>j===i?e.target.valueAsNumber:s)})}/> {speed}%</label>)}
        <EnvironmentDisclosure label={fxLabel("flowWidthTitle")}>
         <small>{fxLabel("flowWidthHelp")}</small>
         <EnvironmentFlowWidthPreview path={draft.fx.flow}/>
         {Array.from({length:draft.fx.flow.p.length/2},(_,i)=><label key={i}>{fxLabel("flowWidthVertex")} {i+1}<input type="range" min={25} max={300} step={5} value={draft.fx!.flow!.widths?.[i]??100} onChange={e=>{const next=setFlowVertexWidth(draft.fx!.flow!,i,e.target.valueAsNumber);if(next)patchMain(next);}}/> {draft.fx!.flow!.widths?.[i]??100}%</label>)}
         <button type="button" onClick={()=>patchMain({...draft.fx!.flow!,widths:undefined})}>{fxLabel("flowWidthReset")}</button>
        </EnvironmentDisclosure>
        <EnvironmentDisclosure label={fxLabel("flowEditPoints")}>
         {Array.from({length:draft.fx.flow.p.length/2},(_,i)=><div className="core-ws-actions" key={i}><small>{i+1}</small>{([0,1] as const).map(axis=><label key={axis}>{axis===0?"X":"Y"}<input type="number" step={.1} min={-1000000} max={1000000} value={draft.fx!.flow!.p[2*i+axis]} onChange={e=>{const n=e.target.valueAsNumber;if(!Number.isFinite(n))return;const old=draft.fx!.flow!,p=[...old.p];p[2*i+axis]=n;const flow=parseFlowPath({...old,p});if(flow)patchMain(flow);}}/></label>)}</div>)}
        </EnvironmentDisclosure>
        <small>{fxLabel("flowActive")}</small>
        <EnvironmentDisclosure label={fxLabel("branchesTitle")}><EnvironmentFlowBranches key={draft.id} zone={draft} main={draft.fx.flow} branches={draft.fx.branches??[]} disabled={busy} onChange={branches=>patchFx({branches})}/></EnvironmentDisclosure>
       </>:<small>{fxLabel("flowNoPath")}</small>}
      </EnvironmentDisclosure>}</>}
     </>}
     </EditorGroup>
     <EditorGroup show={editorTab==="geometry"}><small>{zoneOperations(draft).length} {tr("operations")} · {zoneCost(draft)}/{MAX_ZONE_SEGMENTS}</small>
      <label>{tr("operation")}<select value={operation} onChange={e=>setOperation(Number(e.target.value))}>{zoneOperations(draft).map((op,i)=><option key={i} value={i}>{i+1}. {tr(op.shape.k)}{op.erase?" – "+tr("erase"):""}</option>)}</select></label>
      {operation>0&&draft.operations?.[operation-1]&&<><label>{tr("feather")}<input type="number" min={0} max={200} value={draft.operations[operation-1].feather??draft.feather} onChange={e=>{const n=e.target.valueAsNumber;if(Number.isFinite(n))patch({operations:draft.operations!.map((op,i)=>i===operation-1?{...op,feather:n}:op)});}}/></label><button type="button" className="core-ws-danger" onClick={()=>{patch({operations:draft.operations!.filter((_,i)=>i!==operation-1)});setOperation(0);}}>{tr("removeOperation")}</button></>}
      {zoneOperations(draft)[operation]?.shape.k==="poly"&&(()=>{const shape=zoneOperations(draft)[operation].shape;if(shape.k!=="poly")return null;return <div className="env-item">{Array.from({length:shape.p.length/2},(_,i)=><div className="core-ws-actions" key={i}><small>{i+1}</small>{([0,1] as const).map(axis=><label key={axis}>{axis===0?"X":"Y"}<input type="number" step={.1} value={shape.p[i*2+axis]} onChange={e=>{const n=e.target.valueAsNumber;if(!Number.isFinite(n))return;const p=[...shape.p];p[i*2+axis]=n;const updated={k:"poly" as const,p};if(operation===0)patch({shape:updated});else patch({operations:draft.operations!.map((op,j)=>j===operation-1?{...op,shape:updated}:op)});}}/></label>)}</div>)}</div>;})()}
     </EditorGroup>
     <EditorActions busy={busy} onSave={commit} onCancel={cancelEdit}/>
    </>:<>
     <div className="core-ws-actions">
      <button type="button" disabled={busy||activating} aria-pressed={tool.target===zone.id} onClick={()=>chooseZone(zone.id)}><MousePointer2 size={14}/>{tr(tool.target===zone.id?"paletteSelected":"paletteChooseZone")}</button>
     <button type="button" disabled={busy||activating} onClick={()=>{editBase.current=zone;setOperation(0);setEditorTab("general");setDraft({...zone});setStatus("");}}><Pencil size={14}/>{t("environment.lights.edit")}</button>
     <button type="button" disabled={busy||i===0} className="core-ws-icon-button" aria-label={tr("up")} title={tr("up")} onClick={()=>void save(old=>moveZone(old,zone.id,-1))}><ArrowUp size={14}/></button>
     <button type="button" disabled={busy||i===state.zones.length-1} className="core-ws-icon-button" aria-label={tr("down")} title={tr("down")} onClick={()=>void save(old=>moveZone(old,zone.id,1))}><ArrowDown size={14}/></button>
     <button type="button" className="core-ws-danger" disabled={busy} onClick={()=>{if(window.confirm(tr("confirm")))void save(old=>({...old,zones:old.zones.filter(z=>z.id!==zone.id)}));}}><Trash2 size={14}/>{tr("delete")}</button>
    </div>
    <EnvironmentMapAlignment zone={zone} disabled={busy||activating}/>
    </>}
   </div>)}
  </>}
  {status&&<p role="status">{status==="save"?t("environment.render.saved"):tr(status)}</p>}
  <EnvironmentDisclosure label={t("environment.ui.details")}><p>{tr("limit")}</p><p>{tr("note")}</p></EnvironmentDisclosure>
 </section>;
}
