import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {linkLight,type LinkMode,LOCAL_NATIVE_LIGHT_CONTROLS,readNativeLightControls,writeNativeLightControls} from "./lightNativeControlModel";
import {linkedLightToken} from "./lightModel";
import {SOLAR_COMPOSITORS,readSolarCompositor,writeSolarCompositor,type SolarCompositor} from "./solarCompositorModel";
import {FOG_RENDER_CHANNELS,readFogRenderSelection,writeFogRenderSelection} from "./nativeFogRenderIsolation";
import {ARCHITECTURE_KEY,parseArchitecture,type ArchitectureScene} from "./architectureModel";
import {writeArchitecture,activateNativeVisionScene} from "./architectureService";
import {NATIVE_PLAYER_STATUS} from "./nativePlayerOwnership";
import type {NativePlayerState} from "./nativePlayerVisionModel";
import {useEnvironmentDraft} from "./EnvironmentDraftGuard";
import {EditorTabs,EditorGroup,EditorActions,AngleDiagram} from "./EnvironmentEditorUi";
import {readPreferences} from "../../core/storage/preferences";
import {FX_FAMILIES,defaultLightListFilter,filteredLights,lightListCounts,type LightListFilter} from "./lightCatalogModel";
import {LIGHT_SWITCH_STYLES,lightSwitchStyle,type LightSwitchStyle} from "./lightSwitchTransitionModel";
import {LightCatalogPreview} from "./LightCatalogPreview";
import {LightPresetCatalog} from "./LightPresetCatalog";
import {openLightPlacementCatalog} from "./lightPlacementDialog";
import {lightOptics} from "./lightOpticsModel";
import {applyGraphicPreset,GRAPHIC_PRESETS,lightGlyph,LIGHT_GLYPH_POINTS,type GraphicPreset} from "./lightGraphicPresets";
import {saveLightGroup,deleteLightGroup,toggleLightGroup,groupLightState,MAX_LIGHT_GROUPS,type LightGroup} from "./lightGroupModel";
import {GLASS_PALETTES,GLASS_COLORS,areaProjection,type GlassPalette} from "./lightAreaModel";
import {BEAM_MODES,movingProjection,type BeamMotion} from "./lightBeamMotion";
import {LIGHT_FX_PRESETS,lightFxSettings,lightFxAirflow,lightEffects,lightFxFields,widestLightFx,MAX_LIGHT_FX,type LightFx} from "./lightFxModel";
import {LIGHT_ANIMATIONS,animationPreset} from "./lightAnimationPresets";
import {applyRuleLightPreset,ruleLightPresets} from "./lightRulePresets";
import {LOCAL_LIGHT_FX_SAFE_MODE,readLightFxSafeMode,writeLightFxSafeMode} from "./lightRenderRecovery";
import {isCompactLightRecord,sameLightWire} from "./lightSceneCodec";
import {newLightId,compactNewLight,projectedLightStorage} from "./lightStorageModel";
import {jsonBytes} from "../../core/storage/roomBudget";
import {LOCAL_LIGHT_ADAPTIVE,readAdaptiveLightBudget,writeAdaptiveLightBudget} from "./lightAdaptiveBudget";
import {requestRenderRefresh} from "./environmentLocalSafety";
import {LIGHT_RENDER_STATUS,readLightRenderStatus,type LightRenderStatus} from "./lightRenderStatus";
import {lightEditKey} from "./lightHandleModel";
import {ZONE_SCENE_KEY,parseZones,emptyZones,type ZoneScene} from "./zoneModel";
import {Lightbulb,Link,Eye,Pencil,Save,Trash2,X,MousePointer2} from "lucide-react";
import {EnvironmentRenderTelemetry} from "./EnvironmentRenderTelemetry";
import {EnvironmentValidation} from "./EnvironmentValidation";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {isLightDaytime,scheduledLights,lightOperatingState} from "./lightDayPolicy";
import {createLightPreviewWriter} from "./lightPreview";
import {useEffect,useRef,useState} from "react";
import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneMetadata,subscribeSceneReady,subscribeSceneItems} from "../../core/obr/sdkEvents";
import {LIGHT_SCENE_KEY,MAX_LIGHTS,emptyLights,parseLights,parseLightRecord,parseLight,newLight,appendLight,orphanLightIds,artificialLightAt,setLightProjection,lightVisionEligible,extendedLightVision,type LightScene,type LightSource,type LightProjection} from "./lightModel";
import {readFogItems} from "./fogCompatibilityService";
import {writeLights,selectedVisibleToken,selectedLightCarrier,resolveSceneLights} from "./lightSceneService";
const LIGHT_WORKSPACE_TABS=["lightList","lightGroups","lightDiagnostics"] as const;
const LIGHT_EDITOR_TABS=["general","beam","appearance","lightFx","rules"] as const;
export function EnvironmentLightsPanel({obr,system}:{obr:ObrReadyState;system:string}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.lights."+key);
 const language=readPreferences().language;
 const [state,setState]=useState<LightScene>(emptyLights),[draft,setDraft]=useState<LightSource|null>(null);
 const [carrierNames,setCarrierNames]=useState<Record<string,string>>({});
 const [groupDraft,setGroupDraft]=useState<LightGroup|null>(null),[groupBase,setGroupBase]=useState<LightGroup|null>(null);
 const [workspace,setWorkspace]=useState<typeof LIGHT_WORKSPACE_TABS[number]>("lightList");
 const [filter,setFilter]=useState<LightListFilter>(defaultLightListFilter);
 const [fxFamily,setFxFamily]=useState("all");
 const [animatedPreview,setAnimatedPreview]=useState(false);
 const [editorTab,setEditorTab]=useState<typeof LIGHT_EDITOR_TABS[number]>("general");
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
 const [renderStatus,setRenderStatus]=useState<LightRenderStatus|null>(null);
 const [safeFx,setSafeFx]=useState(readLightFxSafeMode),[nativeControls,setNativeControls]=useState(readNativeLightControls);
 const [fogSelection,setFogSelection]=useState(readFogRenderSelection);
 const [solarCompositor,setSolarCompositor]=useState(readSolarCompositor);
 const [adaptive,setAdaptive]=useState(readAdaptiveLightBudget),[storedBytes,setStoredBytes]=useState(0);
 const [compact,setCompact]=useState(false),[unreadable,setUnreadable]=useState(false);
 const [architecture,setArchitecture]=useState<ArchitectureScene|null>(null);
 const [nativeStatus,setNativeStatus]=useState<{state:NativePlayerState;directSources?:Record<string,number>;roomBlocked?:string[]}|null>(null);
 const [daytime,setDaytime]=useState(false);
 const [zones,setZones]=useState<ZoneScene>(emptyZones);
 const [probe,setProbe]=useState<{light:string;skipped:number;scale:string}|null>(null);
 const previewWriter=useRef<ReturnType<typeof createLightPreviewWriter>|null>(null);
 const generation=useRef(0),saved=useRef(""),editBase=useRef<LightSource|null>(null);
 useEffect(()=>{
  if(!obr.isAvailable||!obr.isReady)return;
  let active=true,revision=0;
  const refresh=async()=>{
   const ticket=++revision,scene=generation.current;
   try{
    const ok=await OBR.scene.isReady();if(!active||ticket!==revision||scene!==generation.current)return;
    setReady(ok);if(!ok)return;
    const meta=await OBR.scene.getMetadata();if(!active||ticket!==revision||scene!==generation.current)return;
    setArchitecture(parseArchitecture(meta[ARCHITECTURE_KEY]));setZones(parseZones(meta[ZONE_SCENE_KEY]));setDaytime(isLightDaytime(meta));
    setStoredBytes(jsonBytes(meta[LIGHT_SCENE_KEY]));setCompact(isCompactLightRecord(meta[LIGHT_SCENE_KEY]));setUnreadable(meta[LIGHT_SCENE_KEY]!=null&&!parseLightRecord(meta[LIGHT_SCENE_KEY]));
    const next=parseLights(meta[LIGHT_SCENE_KEY]),sig=JSON.stringify(next);
    if(sig!==saved.current){saved.current=sig;setState(next);setProbe(null);}
   }catch{if(active)setStatus("error");}
  };
  const names=(items:Item[])=>{if(!active)return;const next=Object.fromEntries(items.filter(isSupportedTacticalTokenItem).map(i=>[i.id,i.name]));setCarrierNames(old=>sameLightWire(old,next)?old:next);};
  let namesRevision=0;const readNames=async()=>{const ticket=++namesRevision,scene=generation.current;try{if(!await OBR.scene.isReady())return;const items=await OBR.scene.items.getItems();if(active&&ticket===namesRevision&&scene===generation.current)names(items);}catch{/* names are optional */}};
  const offItems=subscribeSceneItems(items=>{namesRevision++;names(items);});
  const offReady=subscribeSceneReady(()=>{setCarrierNames({});previewWriter.current?.clear();generation.current++;void readNames();saved.current="";setReady(false);setArchitecture(null);setNativeStatus(null);setWorkspace("lightList");setFilter(defaultLightListFilter());setDaytime(false);setState(emptyLights());setStoredBytes(0);setCompact(false);setUnreadable(false);setZones(emptyZones());setDraft(null);setGroupDraft(null);setGroupBase(null);editBase.current=null;setProbe(null);setStatus("");void refresh();});
  const offMeta=subscribeSceneMetadata(()=>void refresh());
  const readStatus=()=>{if(!active)return;setNativeControls(readNativeLightControls());setSafeFx(readLightFxSafeMode());setAdaptive(readAdaptiveLightBudget());setRenderStatus(readLightRenderStatus(OBR.room.id));try{const value=JSON.parse(localStorage.getItem(NATIVE_PLAYER_STATUS)??"null");setNativeStatus(value?.room===OBR.room.id?value:null);}catch{setNativeStatus(null);}};
  const onStorage=(e:StorageEvent)=>{if(e.key===null||e.key===LIGHT_RENDER_STATUS||e.key===NATIVE_PLAYER_STATUS||e.key===LOCAL_LIGHT_FX_SAFE_MODE||e.key===LOCAL_LIGHT_ADAPTIVE||e.key===LOCAL_NATIVE_LIGHT_CONTROLS)readStatus();};
  window.addEventListener("storage",onStorage);readStatus();
  void refresh();void readNames();return()=>{active=false;generation.current++;offReady();offMeta();offItems();window.removeEventListener("storage",onStorage);};
 },[obr.isAvailable,obr.isReady]);
 const save=async(change:(old:LightScene)=>LightScene|null,format?:"compact"|"standard")=>{
  if(!ready||busy)return;
  const scene=generation.current,room=OBR.room.id,current=()=>scene===generation.current&&room===OBR.room.id;
  setBusy(true);setStatus("");
  try{
   const next=await writeLights(current,change,format);
   const fresh=next&&current()?await OBR.scene.getMetadata().catch(()=>null):null;
   if(current()){if(next){const actual=fresh?parseLights(fresh[LIGHT_SCENE_KEY]):next;if(fresh){setStoredBytes(jsonBytes(fresh[LIGHT_SCENE_KEY]));setCompact(isCompactLightRecord(fresh[LIGHT_SCENE_KEY]));setUnreadable(fresh[LIGHT_SCENE_KEY]!=null&&!parseLightRecord(fresh[LIGHT_SCENE_KEY]));}setState(actual);saved.current=JSON.stringify(actual);setDraft(null);setGroupDraft(null);setGroupBase(null);editBase.current=null;setProbe(null);setStatus("saved");}else setStatus("error");}
  }catch(error){if(current())setStatus(error instanceof Error&&error.message==="lightQuota"?"fxQuota":error instanceof Error&&error.message==="lightCountLimit"?"lightCountLimit":error instanceof Error&&error.message==="invalidEnvironmentRecord"?"storageUnreadable":"error");}finally{setBusy(false);}
 };
 const startSourceVision=async()=>{
  if(!ready||busy||!window.confirm(tr("sourceVisionStartConfirm")))return;
  const scene=generation.current,room=OBR.room.id,current=()=>scene===generation.current&&room===OBR.room.id;
  setBusy(true);setStatus("");
  try{
   if(await OBR.player.getRole()!=="GM"||!current())return;
   const saved=await writeArchitecture(current,old=>({...old,nativeLighting:true}));
   if(!current())return;
   if(!saved){setStatus("sourceVisionStartFailed");return;}
   setArchitecture(saved);
   const result=await activateNativeVisionScene(current);
   if(current()){if(result.status==="requested"){setArchitecture(result.state);setStatus("sourceVisionStarted");}else setStatus("sourceVisionStartFailed");}
  }catch{if(current())setStatus("sourceVisionStartFailed");}finally{setBusy(false);}
 };
 const selected=async(action:"attach"|"probe")=>{
  if(!ready||busy)return;
  const scene=generation.current,room=OBR.room.id,current=()=>scene===generation.current&&room===OBR.room.id;
  try{
   if(await OBR.player.getRole()!=="GM"||!current())return;
   const [items,selection]=await Promise.all([OBR.scene.items.getItems(),OBR.player.getSelection()]);
   if(!current())return;
   const token=action==="attach"?selectedLightCarrier(items,selection):selectedVisibleToken(items,selection);if(!token){setStatus("select");return;}
   if(action==="attach"){
    await save(old=>{const shape=token.type==="SHAPE",source=newLight(newLightId(),tr(shape?"window":"torch")+" "+(old.lights.length+1),{kind:shape?"shape":"token",itemId:token.id});if(old.lights.length>=MAX_LIGHTS)throw Error("lightCountLimit");return appendLight(old,compactNewLight(applyGraphicPreset(source,shape?"window":"torch",system,language)));});
   }else{
    const [meta,dpi,scale,local]=await Promise.all([OBR.scene.getMetadata(),OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),readFogItems()]);
    if(!current())return;
    const frame=resolveSceneLights(scheduledLights(parseLights(meta[LIGHT_SCENE_KEY]),isLightDaytime(meta)),items,dpi,scale.raw,local,parseZones(meta[ZONE_SCENE_KEY]));
    setProbe({light:artificialLightAt(frame.sources,token.position),skipped:frame.skippedRules??frame.skipped,scale:scale.raw});setStatus("");
   }
  }catch{if(current())setStatus("error");}
 };
 const linkExisting=async(l:LightSource,mode:LinkMode)=>{if(!ready||busy)return;const scene=generation.current,room=OBR.room.id,current=()=>scene===generation.current&&room===OBR.room.id;try{if(await OBR.player.getRole()!=="GM"||!current())return;const [items,selection]=await Promise.all([OBR.scene.items.getItems(),OBR.player.getSelection()]);if(!current())return;const token=mode==="detach"?undefined:selectedVisibleToken(items,selection);if(mode!=="detach"&&!token){setStatus("select");return;}await save(old=>{const existing=old.lights.find(x=>x.id===l.id);if(!existing||JSON.stringify(existing)!==JSON.stringify(l))return null;const next=linkLight(existing,items,token,mode);return next?{...old,lights:old.lights.map(x=>x.id===l.id?next:x)}:null;});}catch{if(current())setStatus("error");}};
 const removeOrphans=async()=>{
  if(!ready||busy)return;const scene=generation.current,room=OBR.room.id,current=()=>scene===generation.current&&room===OBR.room.id;
  try{if(await OBR.player.getRole()!=="GM"||!current())return;const items=await OBR.scene.items.getItems();if(!current())return;
   const ids=orphanLightIds(state,new Set(items.map(i=>i.id)));if(!ids.length){setStatus("noOrphans");return;}
   if(!window.confirm(tr("confirmOrphans")+" ("+ids.length+")")||!current())return;
   const fresh=await OBR.scene.items.getItems();if(!current())return;const existing=new Set(fresh.map(i=>i.id));
   await save(old=>{const missing=new Set(orphanLightIds(old,existing).filter(id=>ids.includes(id)));return missing.size?{...old,lights:old.lights.filter(l=>!missing.has(l.id))}:null;});
  }catch{if(current())setStatus("error");}
 };
 const openMap=async(id?:string)=>{const scene=generation.current,room=OBR.room.id,current=()=>scene===generation.current&&room===OBR.room.id;try{if(!ready||await OBR.player.getRole()!=="GM"||!current())return;if(!id){await openLightPlacementCatalog(room);return;}localStorage.setItem(lightEditKey(room),id);const tool="fr.quentin.tactical-gm-suite/environment/lightTool",mode=tool+(id?"/edit":"/place");await OBR.tool.activateTool(tool);if(!current())return;await OBR.tool.activateMode(tool,mode);if(!current())return;if(await OBR.tool.getActiveToolMode()!==mode)throw Error("lightMode");if(current())setStatus(id?"handleHelp":"place");}catch{if(current())setStatus("error");}};
 useEffect(()=>{if(!ready)return;const writer=createLightPreviewWriter(OBR.room.id);previewWriter.current=writer;return ()=>{writer.clear();if(previewWriter.current===writer)previewWriter.current=null;};},[ready]);
 useEffect(()=>{const base=editBase.current;if(draft&&base&&ready)previewWriter.current?.update(base,draft);else previewWriter.current?.clear();},[draft,ready]);
 const patch=(change:Partial<LightSource>)=>setDraft(old=>{if(!old)return null;const next={...old,...change};if(!lightVisionEligible(next))delete next.vision;return next;});
 const commit=()=>{
  const edited=parseLight(draft),original=editBase.current;
  if(!edited||!original||edited.id!==original.id){setStatus("error");return;}
  if(projectedLightStorage({...state,lights:state.lights.map(l=>l.id===edited.id?edited:l)},compact).bytes>capacity.maxBytes){setStatus("fxQuota");return;}
  void save(old=>old.lights.some(l=>l.id===edited.id&&JSON.stringify(l)===JSON.stringify(original))?{...old,lights:old.lights.map(l=>l.id===edited.id?edited:l)}:null);
 };
 const numeric=(key:"bright"|"outer"|"direction"|"coneAngle"|"intensity",min:number,max:number,step=.1)=>draft?<label>{tr(key)} <input type="number" min={min} max={max} step={step} value={Number.isFinite(draft[key])?draft[key]:""} onChange={e=>patch({[key]:e.target.valueAsNumber})}/></label>:null;
 const dirty=!!groupDraft&&JSON.stringify(groupDraft)!==JSON.stringify(groupBase)||!!draft&&!!editBase.current&&JSON.stringify(draft)!==JSON.stringify(editBase.current);
 useEnvironmentDraft(dirty,busy);
 useEffect(()=>{setFilter(f=>f.group.startsWith("id:")&&!state.groups?.some(g=>g.id===f.group.slice(3))?{...f,group:"all"}:f);},[state.groups]);
 const counts=lightListCounts(state,daytime);
 const capacity=projectedLightStorage(state,compact),used=storedBytes;
 const alternate=projectedLightStorage(state,!compact);
 const changeFormat=()=>{if(busy||unreadable||!state.lights.length||alternate.bytes>capacity.maxBytes||!window.confirm(tr(compact?"storageStandardConfirm":"storageCompactConfirm")))return;void save(old=>sameLightWire(old,state)?old:null,compact?"standard":"compact");};
 const parsedDraft=draft?parseLight(draft):null;
 const projected=parsedDraft?projectedLightStorage({...state,lights:state.lights.map(l=>l.id===parsedDraft.id?parsedDraft:l)},compact):null;
 const full=unreadable||capacity.remainingSources===0||used>=capacity.maxBytes;
 const visibleLights=filteredLights(state,filter,daytime,l=>tr(l.projection??l.shape)+" "+(l.graphicPreset?tr(l.graphicPreset):""));
 const openEditor=(l:LightSource,tab:typeof LIGHT_EDITOR_TABS[number])=>{editBase.current=l;setEditorTab(tab);setAnimatedPreview(false);setFxFamily("all");setDraft({...l});setStatus("");};
 const cancelEdit=()=>{if(busy||dirty&&!window.confirm(t("environment.ui.discardNavigation")))return;editBase.current=null;setDraft(null);};
 return <section className="core-ws-surface core-ws-section">
  <h2><Lightbulb size={19} aria-hidden="true"/>{tr("title")}</h2>{draft&&<small role="status">{tr("livePreview")}</small>}{!draft&&!groupDraft&&<EditorTabs items={LIGHT_WORKSPACE_TABS} value={workspace} onChange={setWorkspace}/>}
  {ready&&!draft&&!groupDraft&&workspace==="lightList"&&<div className="env-light-capacity-mini"><span>{capacity.count}/{capacity.maxSources} {tr("configuredSources")}</span><button type="button" onClick={()=>setWorkspace("lightDiagnostics")} aria-label={tr("storageCapacity")}><progress aria-label={tr("storageCapacity")} value={Math.min(used,capacity.maxBytes)} max={capacity.maxBytes}/><small>{Math.round(used/capacity.maxBytes*100)} %</small></button></div>}
  {ready&&!draft&&!groupDraft&&workspace==="lightList"&&counts.on>0&&<div className="env-item"><small role="status">{tr("visualStatus")} : {renderStatus?.state==="created"?renderStatus.resolved+"/"+renderStatus.requested+" — "+tr("visualState.created"):tr("visualState."+(renderStatus?.state??"unknown"))}</small>{renderStatus?.solar?.reason==="applied"&&<small>{tr("solarReadbackOpacity")} : {Math.round((renderStatus.solar.opacity??0)*100)} %</small>}{renderStatus?.state!=="created"&&<button type="button" onClick={()=>setWorkspace("lightDiagnostics")}>{tr("fxSafeDiagnostics")}</button>}<button type="button" disabled={busy} onClick={()=>{const next={...readFogRenderSelection(),solar:true};if(writeSolarCompositor("advanced")&&writeFogRenderSelection(next)&&requestRenderRefresh(OBR.room.id)){setFogSelection(next);setSolarCompositor("advanced");setStatus("");}else setStatus("error");}}>{tr("restoreNightLighting")}</button></div>}
  {ready&&full&&workspace!=="lightDiagnostics"&&<small role="status">{tr(unreadable?"storageUnreadable":capacity.remainingSources===0?"lightCountLimit":"fxQuota")}</small>}
  {draft&&projected&&projected.bytes>capacity.maxBytes&&<small role="status">{tr("fxQuota")}</small>}
  {ready&&!draft&&!groupDraft&&workspace==="lightDiagnostics"&&<div className="env-item"><strong>{tr("storageCapacity")} · {capacity.count}/{capacity.maxSources}</strong><progress aria-label={tr("storageCapacity")} value={Math.min(used,capacity.maxBytes)} max={capacity.maxBytes}/><small>{used.toLocaleString(language)} / {capacity.maxBytes.toLocaleString(language)} {tr("storageBytes")}</small>{projected&&<small>{tr("storageAfterEdit")} : {projected.bytes.toLocaleString(language)} / {capacity.maxBytes.toLocaleString(language)} {tr("storageBytes")}</small>}{projected&&projected.bytes>capacity.maxBytes&&<small role="status">{tr("fxQuota")}</small>}{capacity.count>=12&&<small>{tr("storageUpgradeHelp")}</small>}{full&&<small role="status">{tr(unreadable?"storageUnreadable":capacity.remainingSources===0?"lightCountLimit":"fxQuota")}</small>}<small>{tr("storageCapacityHelp")}</small><small>{tr("storageFormat")} : {tr(compact?"storageCompact":"storageStandard")}</small>{compact&&<small>{tr("storageCompactWarning")}</small>}{!draft&&!unreadable&&state.lights.length>0&&<EnvironmentDisclosure label={tr("storageOptimize")}><small>{tr(compact?"storageStandardSize":"storageCompactSize")} : {alternate.bytes.toLocaleString(language)} {tr("storageBytes")}</small>{!compact&&used>alternate.bytes&&<small>{tr("storageSavings")} : {(used-alternate.bytes).toLocaleString(language)} {tr("storageBytes")} ({Math.round((used-alternate.bytes)*100/used)} %)</small>}<button type="button" disabled={busy||alternate.bytes>capacity.maxBytes} onClick={changeFormat}>{tr(compact?"storageRestoreStandard":"storageEnableCompact")}</button>{compact&&alternate.bytes>capacity.maxBytes&&<small>{tr("storageStandardTooLarge")}</small>}<small>{tr("storageCompactWarning")}</small></EnvironmentDisclosure>}</div>}
  {!draft&&!groupDraft&&workspace!=="lightDiagnostics"&&(safeFx||renderStatus?.fxFallback==="automatic")&&<div className="env-item"><small role="status">{tr(safeFx?"fxSafeManual":"fxSafeAutomatic")}</small><button type="button" onClick={()=>setWorkspace("lightDiagnostics")}>{tr("fxSafeDiagnostics")}</button></div>}
  {!draft&&!groupDraft&&workspace==="lightDiagnostics"&&architecture?.native&&architecture.playerVision&&architecture.autoVision!==false&&<EnvironmentDisclosure label={tr("fogIsolationTitle")}><div className="env-item">
   <small>{tr("fogIsolationHelp")}</small>
   {FOG_RENDER_CHANNELS.map(channel=><label key={channel}><input type="checkbox" checked={fogSelection[channel]} onChange={e=>{const next={...fogSelection,[channel]:e.target.checked};if(writeFogRenderSelection(next)){setFogSelection(next);setStatus("");}else setStatus("error");}}/>{tr("fogIsolation."+channel)}</label>)}
   <button type="button" onClick={()=>{const next={solar:false,weather:false,fx:false};if(writeFogRenderSelection(next)){setFogSelection(next);setStatus("");}else setStatus("error");}}>{tr("fogIsolationReset")}</button>
   {fogSelection.solar&&<><label>{tr("fogCompositorTitle")}<select value={solarCompositor} onChange={e=>{const value=e.target.value as SolarCompositor;if(writeSolarCompositor(value)){setSolarCompositor(value);setStatus("");}else setStatus("error");}}>{SOLAR_COMPOSITORS.map(value=><option key={value} value={value}>{tr("fogCompositor."+value)}</option>)}</select></label><small>{tr("fogCompositorHelp")}</small>{renderStatus?.solar&&<div className="env-item" role="status"><strong>{tr("solarReadback")}</strong><small>{tr("solarReadbackPhase")} : {renderStatus.solar.phase?t("environment.phase."+renderStatus.solar.phase):"—"} · {tr("solarReadbackBrightness")} : {renderStatus.solar.brightness===null?"—":Math.round(renderStatus.solar.brightness*100)+" %"}</small><small>{tr("solarReadbackOpacity")} : {renderStatus.solar.opacity===null?"—":Math.round(renderStatus.solar.opacity*100)+" %"}</small><small>{tr("solarReadback."+renderStatus.solar.reason)}</small></div>}</>}
   <small>{tr("fogIsolationLocal")}</small>
  </div></EnvironmentDisclosure>}
  {!draft&&!groupDraft&&workspace==="lightDiagnostics"&&<><EnvironmentRenderTelemetry obr={obr}/><div className="env-item"><strong>{tr("nativeControlTitle")}</strong><label><input type="checkbox" checked={nativeControls} onChange={e=>{const on=e.target.checked;if(writeNativeLightControls(on)){setNativeControls(on);setStatus("");}else setStatus("error");}}/>{tr("nativeControlToggle")}</label><small>{tr("nativeControlHelp")}</small></div><EnvironmentValidation obr={obr}/><div className="env-item"><strong>{tr("visualStatus")}</strong><small role="status">{tr("visualState."+(renderStatus?.state??"unknown"))}{renderStatus?" · "+renderStatus.resolved+"/"+renderStatus.requested+" "+tr("visualSources"):""}</small>{renderStatus&&renderStatus.skipped>0&&<small>{tr("visualSkipped")} : {renderStatus.skipped}</small>}{!!renderStatus?.wallLimited&&<small role="alert">{tr("wallLimited")} : {renderStatus.wallLimited}</small>}{renderStatus?.fxRequested!==undefined&&<small>{tr("fxRenderCount")} : {renderStatus.fxResolved??0}/{renderStatus.fxRequested}</small>}{renderStatus?.zoomBand!==undefined&&<small>{tr("zoomDetail")} : {tr("zoomDetail."+renderStatus.zoomBand)}</small>}<small>{tr("zoomDetailHelp")}</small><small>{tr("fxRenderVerificationHelp")}</small>{renderStatus?.metrics&&<small>{tr("renderMetrics")} : {renderStatus.metrics.surfaces} · {tr("renderMetricsSources")} : {renderStatus.metrics.maxSources} · {tr("renderMetricsUniforms")} : {renderStatus.metrics.maxUniforms} · {tr("renderMetricsShader")} : {renderStatus.metrics.maxShaderChars.toLocaleString(language)}</small>}</div><div className="env-item"><strong>{tr("adaptiveTitle")}</strong><label><input type="checkbox" checked={adaptive} onChange={e=>{const value=e.target.checked;if(writeAdaptiveLightBudget(value)){setAdaptive(value);setStatus("");}else setStatus("error");}}/>{tr("adaptiveToggle")}</label><small>{tr("adaptiveHelp")}</small>{adaptive&&renderStatus?.effectiveQuality&&<small>{tr("adaptiveQuality")} : {tr("adaptive."+renderStatus.effectiveQuality)} / {tr("adaptive."+(renderStatus.requestedQuality??renderStatus.effectiveQuality))}</small>}{adaptive&&renderStatus?.updateMs!==undefined&&<small>{tr("adaptiveLatency")} : {renderStatus.updateMs} ms</small>}</div><div className="env-item"><strong>{tr("fxSafeTitle")}</strong><label><input type="checkbox" checked={safeFx} onChange={e=>{const value=e.target.checked;if(writeLightFxSafeMode(value)){setSafeFx(value);setStatus("");}else setStatus("error");}}/>{tr("fxSafeToggle")}</label><small>{tr("fxSafeHelp")}</small>{(safeFx||renderStatus?.fxFallback==="automatic")&&<small role="status">{tr(safeFx?"fxSafeManual":"fxSafeAutomatic")}</small>}<button type="button" disabled={!ready||safeFx} onClick={()=>{if(requestRenderRefresh(OBR.room.id))setStatus("fxRetryRequested");else setStatus("error");}}>{tr("fxSafeRetry")}</button></div><div className="env-item"><strong>{tr("sourceVision")}</strong><small>{nativeStatus?t("environment.playerEngine.state."+nativeStatus.state):tr("visualState.unknown")}</small><small>{t("vision.ui.nativeLightEditorHelp")}</small><button type="button" disabled={busy||!ready} onClick={()=>void startSourceVision()}>{tr("sourceVisionStart")}</button></div></>}
  {!ready?<p role="status">{t("environment.render.noScene")}</p>:<>
   {!draft&&workspace==="lightGroups"&&<div className="env-item"><strong>{tr("groups")}</strong><small>{tr("groupsHelp")}</small>
   {groupDraft?<><label>{tr("groupName")}<input value={groupDraft.name} maxLength={60} onChange={e=>setGroupDraft(g=>g?{...g,name:e.target.value}:null)}/></label>{state.lights.map(l=><label key={l.id}><input type="checkbox" checked={groupDraft.members.includes(l.id)} onChange={e=>setGroupDraft(g=>g?{...g,members:e.target.checked?[...new Set([...g.members,l.id])]:g.members.filter(id=>id!==l.id)}:null)}/>{l.name}</label>)}<EditorActions busy={busy} onSave={()=>void save(old=>saveLightGroup(old,groupDraft,groupBase))} onCancel={()=>{if(!dirty||window.confirm(t("environment.ui.discardNavigation"))){setGroupDraft(null);setGroupBase(null);}}}/></>:<><button type="button" disabled={busy||(state.groups?.length??0)>=MAX_LIGHT_GROUPS} onClick={()=>{setGroupBase(null);setGroupDraft({id:newLightId(),name:"",members:[]});}}>{tr("groupNew")}</button>{!state.groups?.length&&<small>{tr("noGroups")}</small>}{state.groups?.map(g=>{const s=groupLightState(state,g);return <div className="env-item" key={g.id}><strong>{g.name}</strong><small>{s.on}/{s.total} · {tr("groupState."+s.state)}</small><small>{g.members.map(id=>state.lights.find(l=>l.id===id)?.name).filter(Boolean).join(" · ")||tr("noGroupMembers")}</small><div className="core-ws-actions"><button type="button" disabled={busy||!s.total} onClick={()=>void save(old=>toggleLightGroup(old,g,s.state!=="on"))}>{tr(s.state==="on"?"groupOff":"groupOn")}</button>{s.state==="mixed"&&<button type="button" disabled={busy} onClick={()=>void save(old=>toggleLightGroup(old,g,false))}>{tr("groupOff")}</button>}<button type="button" disabled={busy} onClick={()=>{setGroupBase(g);setGroupDraft({...g,members:[...g.members]});}}>{tr("edit")}</button><button type="button" disabled={busy||!s.total} onClick={()=>{setFilter({...defaultLightListFilter(),group:"id:"+g.id});setWorkspace("lightList");}}>{tr("showGroup")}</button><button type="button" disabled={busy} onClick={()=>{if(window.confirm(tr("groupDeleteConfirm")))void save(old=>deleteLightGroup(old,g));}}>{tr("delete")}</button></div></div>;})}</>}
   </div>}
   {!draft&&!groupDraft&&workspace==="lightList"&&<><div className="env-light-summary">{(["on","standby","off"] as const).map(key=><button type="button" key={key} aria-pressed={filter.state===key} className={filter.state===key?"env-primary":""} onClick={()=>setFilter(f=>({...f,state:f.state===key?"all":key}))}><strong>{counts[key]}</strong><small>{tr("filterState."+key)}</small></button>)}</div><div className="core-ws-actions env-light-main-actions"><button type="button" disabled={busy||full} className="env-primary" onClick={()=>void openMap()}><Lightbulb size={16}/>{tr("openTool")}</button><button type="button" disabled={busy||full} onClick={()=>void selected("attach")}><Link size={14}/>{tr("attach")}</button></div>
   <EnvironmentDisclosure label={tr("listFilters")}><div className="env-light-filters"><label>{tr("searchLights")}<input type="search" value={filter.query} onChange={e=>setFilter(f=>({...f,query:e.target.value}))} placeholder={tr("searchLightsHint")}/></label><div className="env-field-pair"><label>{tr("filterGroup")}<select value={filter.group} onChange={e=>setFilter(f=>({...f,group:e.target.value}))}><option value="all">{tr("filterAll")}</option><option value="ungrouped">{tr("filterUngrouped")}</option>{state.groups?.map(g=><option key={g.id} value={"id:"+g.id}>{g.name}</option>)}</select></label><label>{tr("filterOperating")}<select value={filter.state} onChange={e=>setFilter(f=>({...f,state:e.target.value as LightListFilter["state"]}))}><option value="all">{tr("filterAll")}</option>{(["on","standby","off"] as const).map(key=><option key={key} value={key}>{tr("filterState."+key)}</option>)}</select></label></div><div className="core-ws-actions"><small>{visibleLights.length}/{state.lights.length} {tr("visualSources")}</small>{(filter.query||filter.group!=="all"||filter.state!=="all")&&<button type="button" onClick={()=>setFilter(defaultLightListFilter())}>{tr("resetFilters")}</button>}</div></div></EnvironmentDisclosure>
   {!state.lights.length?<p>{tr("empty")}</p>:!visibleLights.length?<p>{tr("noMatches")}</p>:null}</>}
   {!draft&&!groupDraft&&workspace==="lightDiagnostics"&&<><button type="button" disabled={busy} onClick={()=>void selected("probe")}><Eye size={14}/>{tr("probe")}</button>
   {probe&&<p role="status">{tr("probeResult")} : <strong>{probe.light==="dark"?tr("noArtificial"):t("environment.light."+probe.light)}</strong> · {tr("scale")}: {probe.scale} · {tr("probeSkipped")}: {probe.skipped}</p>}
   {!groupDraft&&state.lights.some(l=>l.anchor.kind!=="fixed")&&<button type="button" disabled={busy} onClick={()=>void removeOrphans()}><Trash2 size={14}/>{tr("removeOrphans")}</button>}
   </>}
   {draft&&!state.lights.some(l=>l.id===draft.id)&&<div className="env-item"><p role="status">{tr("error")}</p><button type="button" onClick={cancelEdit}>{t("environment.editor.back")}</button></div>}
   {!groupDraft&&(draft?state.lights.filter(l=>l.id===draft.id):workspace==="lightList"?visibleLights:[]).map(l=><div key={l.id} className="env-item" data-editing={draft?.id===l.id}><small className="env-light-operating" data-state={lightOperatingState(draft??l,daytime)}>{tr("operating."+lightOperatingState(draft??l,daytime))}</small>
    <div className="env-item-heading"><strong><svg width="20" height="20" viewBox="-1 -1 2 2" aria-hidden="true"><circle r=".95" fill={l.color}/><polygon points={LIGHT_GLYPH_POINTS[lightGlyph(l)].map(p=>p.join(",")).join(" ")} fill="none" stroke="#20242c" strokeWidth=".14"/></svg>{l.name}</strong><small>{tr(l.anchor.kind==="fixed"?l.anchor.linkedTokenId?"linkRemote":"fixed":l.anchor.kind==="shape"?"shapeAttached":"linkFollow")} · {l.bright}/{l.outer} {tr(l.unit)} · {tr(l.projection??l.shape)}{l.enabled?"":" · "+t("environment.solar.off")}{l.vision?" · "+tr("sourceVision")+" : "+tr("sourceVision."+l.vision):" · "+tr("realIllumination")}{l.zoneId?" · "+(zones.zones.find(z=>z.id===l.zoneId)?.name??tr("missingZone")):""}</small>{linkedLightToken(l.anchor)&&<small><Link size={12}/>{tr("linkedCharacter")} : <strong>{carrierNames[linkedLightToken(l.anchor)!]||tr("linkedCharacterMissing")}</strong></small>}</div>
    {!draft&&<div className="env-light-card-meta">{(state.groups??[]).filter(g=>g.members.includes(l.id)).map(g=><small key={g.id}>{g.name}</small>)}{l.vision&&<small className="env-light-vision-state" data-active={lightOperatingState(l,daytime)==="on"&&nativeStatus?.state==="active"&&(nativeStatus.directSources?.[l.id]??0)>0}>{lightOperatingState(l,daytime)!=="on"?tr("visionStandbyShort"):nativeStatus?.state==="active"&&(nativeStatus.directSources?.[l.id]??0)>0?tr("visionReadyShort"):nativeStatus?.roomBlocked?.includes(l.id)?tr("visionRoomBlockedShort"):tr("visionPendingShort")}</small>}</div>}
    {draft?.id===l.id?<>
     <EditorTabs items={LIGHT_EDITOR_TABS} value={editorTab} onChange={setEditorTab}/>
     <EditorGroup show={editorTab==="general"}>
     <label>{tr("name")} <input value={draft.name} maxLength={80} onChange={e=>patch({name:e.target.value})}/></label>
     <div className="env-light-current-preset"><small>{tr("preset")}</small><strong>{draft.graphicPreset?tr(draft.graphicPreset):tr(draft.projection??draft.shape)}</strong></div>
     <EnvironmentDisclosure label={tr("changePreset")}>
     {editorTab==="general"&&<>{draft.vision&&<small>{tr("presetVisionWarning")}</small>}<LightPresetCatalog system={system} language={language} tr={tr} selected={draft.graphicPreset as GraphicPreset|undefined} shapeAnchor={draft.anchor.kind==="shape"} busy={busy} onSelect={key=>{if(lightEffects(draft).length&&!window.confirm(tr("fxReplacePresetConfirm")))return;setDraft(old=>old?applyGraphicPreset(old,key,system,language):null);}}/>
     <EnvironmentDisclosure label={tr("catalogPreviewTitle")} onOpenChange={setAnimatedPreview}>{animatedPreview&&<LightCatalogPreview keys={GRAPHIC_PRESETS} draft={draft} system={system} language={language} busy={busy} tr={tr} onApply={key=>{if(lightEffects(draft).length&&!window.confirm(tr("fxReplacePresetConfirm")))return;setDraft(old=>old?applyGraphicPreset(old,key,system,language):null);}}/>}</EnvironmentDisclosure></>}
     </EnvironmentDisclosure>
     {Object.keys(ruleLightPresets(system)).length>0&&<label>{tr("rulePreset")}<select value="" onChange={e=>{const key=e.target.value;setDraft(old=>old?applyRuleLightPreset(old,system,key,language)??old:null);}}><option value="">—</option>{Object.keys(ruleLightPresets(system)).map(key=>{const p=applyRuleLightPreset(draft,system,key,language);return <option key={key} value={key}>{tr(key)}{p?" — "+p.bright+"/"+p.outer+" "+tr(p.unit):""}</option>;})}</select><small>{tr("rulePresetHelp")}</small></label>}
     <label><input type="checkbox" checked={draft.enabled} onChange={e=>patch({enabled:e.target.checked})}/> {tr("enabled")}</label>
     </EditorGroup>
     <EditorGroup show={editorTab==="beam"}>
     <div className="env-light-map-command"><button type="button" disabled={busy||draft.anchor.kind==="shape"} onClick={()=>void openMap(draft.id)}><MousePointer2 size={14}/>{tr("mapEdit")}</button><EnvironmentDisclosure label={tr("mapRangeLegendTitle")}><small>{tr("mapRangeLegend")}</small></EnvironmentDisclosure>{draft.vision&&JSON.stringify(draft)!==JSON.stringify(editBase.current)&&<small role="status">{tr("mapDraftBlocked")} {editBase.current?tr("mapSavedRange")+" : "+editBase.current.bright+"/"+editBase.current.outer+" "+tr(editBase.current.unit):""}</small>}</div>
     <div className="env-diagram-card"><AngleDiagram areaKind={areaProjection(draft.projection)?draft.projection:draft.projection==="wall"&&draft.length!==undefined?"windowBeam":undefined} areaRatio={areaProjection(draft.projection)||draft.projection==="wall"&&draft.length!==undefined?(draft.length??0)/Math.max(.1,draft.outer):undefined} lineRatio={draft.projection==="line"?(draft.length??0)/Math.max(.1,draft.outer):undefined} angle={draft.shape==="circle"?360:draft.coneAngle} offset={draft.direction} ratio={draft.outer>0?draft.bright/draft.outer:0} color={draft.color} fxRatio={widestLightFx(draft)?lightFxSettings(widestLightFx(draft)!,draft.color).radius/100:undefined} fxColor={widestLightFx(draft)?lightFxSettings(widestLightFx(draft)!,draft.color).color:undefined}/><div><strong>{tr(draft.projection??draft.shape)}</strong><small>{tr("bright")} : {Number.isFinite(draft.bright)?draft.bright:"—"} {tr(draft.unit)}</small><small>{tr("outer")} : {Number.isFinite(draft.outer)?draft.outer:"—"} {tr(draft.unit)}</small><small>{t("environment.editor.diagram")}</small></div></div>
     <label>{tr("unit")} <select value={draft.unit} onChange={e=>patch({unit:e.target.value as LightSource["unit"]})}>{(["grid","feet","meters"] as const).map(x=><option key={x} value={x}>{tr(x)}</option>)}</select></label>
     <div className="env-field-pair">{numeric("bright",0,500,.1)}{numeric("outer",.1,500,.1)}</div>
     <label>{tr("shape")} <select value={draft.projection??draft.shape} onChange={e=>setDraft(old=>old?setLightProjection(old,e.target.value as "circle"|"cone"|LightProjection):null)}><option value="circle">{tr("circle")}</option><option value="cone">{tr("cone")}</option><option value="wall">{tr("wall")}</option><option value="line" disabled={draft.anchor.kind==="shape"}>{tr("line")}</option><option value="rotatingBeam" disabled={draft.anchor.kind==="shape"}>{tr("rotatingBeam")}</option><option value="searchBeam" disabled={draft.anchor.kind==="shape"}>{tr("searchBeam")}</option><option value="hearth" disabled={draft.anchor.kind==="shape"}>{tr("hearth")}</option><option value="windowBeam" disabled={draft.anchor.kind==="shape"}>{tr("windowBeam")}</option></select></label>
     {draft.projection==="wall"&&<><small>{tr("wallHelp")}</small>{draft.anchor.kind!=="shape"&&<><label><input type="checkbox" checked={draft.length!==undefined} onChange={e=>patch(e.target.checked?{length:Math.max(.1,Math.round(draft.outer*.25*10)/10)}:{length:undefined})}/>{tr("wallWidthEnabled")}</label>{draft.length!==undefined&&<label>{tr("wallWidth")} ({tr(draft.unit)}) <input type="number" min={.1} max={500} step={.1} value={draft.length} onChange={e=>patch({length:e.target.valueAsNumber})}/></label>}</>}</>}
     {draft.projection==="line"&&<><small>{tr("lineHelp")}</small><label>{tr("length")} ({tr(draft.unit)}) <input type="number" min={.1} max={500} step={.1} value={draft.length??draft.outer} onChange={e=>patch({length:e.target.valueAsNumber})}/></label>{numeric("direction",0,360)}</>}
     {draft.shape==="cone"&&<>{numeric("direction",0,360)}{draft.projection!=="wall"&&draft.projection!=="windowBeam"&&numeric("coneAngle",5,180)}</>}
     {areaProjection(draft.projection)&&<><small>{tr(draft.projection+"Help")}</small><label>{tr(draft.projection==="hearth"?"hearthDiameter":"windowWidth")} ({tr(draft.unit)}) <input type="number" min={.1} max={500} step={.1} value={draft.length??draft.outer} onChange={e=>patch({length:e.target.valueAsNumber})}/></label>{draft.projection==="windowBeam"&&<><strong>{tr("glassPalette")}</strong><div className="env-preset-grid">{GLASS_PALETTES.map(key=><button key={key} type="button" aria-pressed={draft.glass===key} className={draft.glass===key?"env-primary":""} onClick={()=>patch({glass:key as GlassPalette})}><span className="env-light-swatch" style={{background:"linear-gradient(90deg,"+GLASS_COLORS[key].join(",")+")"}}/>{tr("glass."+key)}</button>)}</div><small>{tr("glassHelp")}</small></>}</>}
     {movingProjection(draft.projection)&&draft.beamMotion&&(()=>{const m=draft.beamMotion,change=(p:Partial<BeamMotion>)=>patch({beamMotion:{...m,...p}});return <div className="env-item"><strong>{tr("beamMovement")}</strong><small>{tr(draft.projection==="rotatingBeam"?"rotatingBeamHelp":"searchBeamHelp")}</small>
      {draft.projection==="searchBeam"&&<label>{tr("beamMode")} <select value={m.mode} onChange={e=>change({mode:e.target.value as BeamMotion["mode"]})}>{BEAM_MODES.map(x=><option key={x} value={x}>{tr("beamMode."+x)}</option>)}</select></label>}
      <label>{tr("beamSpeed")} · {m.speed}°/s<input type="range" min={1} max={90} step={1} value={m.speed} onChange={e=>change({speed:e.target.valueAsNumber})}/></label>
      <label><input type="checkbox" checked={m.reverse} onChange={e=>change({reverse:e.target.checked})}/>{tr("beamReverse")}</label>
      {m.mode!=="rotate"&&<label>{tr("beamArc")} · {m.arc}°<input type="range" min={10} max={360} step={5} value={m.arc} onChange={e=>change({arc:e.target.valueAsNumber})}/></label>}
      {draft.projection==="searchBeam"&&<><label>{tr("beamSpot")} · {m.spot}%<input type="range" min={3} max={35} step={1} value={m.spot} onChange={e=>change({spot:e.target.valueAsNumber})}/></label><label>{tr("beamReach")} · {m.reach}%<input type="range" min={20} max={95} step={1} value={m.reach} onChange={e=>change({reach:e.target.valueAsNumber})}/></label><small>{tr("beamSpotHelp")}</small></>}
      <small>{tr("beamDecorative")}</small></div>;})()}
     </EditorGroup>
     <EditorGroup show={editorTab==="appearance"}>
     <label>{tr("color")} <input type="color" value={draft.color} onChange={e=>patch({color:e.target.value})}/></label>
     <label>{tr("intensity")} · {draft.intensity}%<input type="range" min={0} max={100} step={1} value={draft.intensity} onChange={e=>patch({intensity:e.target.valueAsNumber})}/></label><small>{tr("falloffHelp")}</small>
     <label>{tr("shadowSoftness")} · {draft.shadowSoftness??45}%<input type="range" min={0} max={100} step={5} value={draft.shadowSoftness??45} onChange={e=>patch({shadowSoftness:e.target.valueAsNumber})}/></label><small>{tr("shadowSoftnessHelp")}</small>
     <label>{tr("diffusion")} · {draft.diffusion??50}%<input type="range" min={0} max={100} step={5} value={draft.diffusion??50} onChange={e=>patch({diffusion:e.target.valueAsNumber})}/></label><small>{tr("diffusionHelp")}</small>
     <EnvironmentDisclosure label={tr("opticsTitle")}><label>{tr("halo")} · {lightOptics(draft).halo}%<input type="range" min={0} max={100} step={5} value={lightOptics(draft).halo} onChange={e=>patch({halo:e.target.valueAsNumber})}/></label><small>{tr("haloHelp")}</small><label>{tr("textureRetention")} · {lightOptics(draft).textureRetention}%<input type="range" min={0} max={100} step={5} value={lightOptics(draft).textureRetention} onChange={e=>patch({textureRetention:e.target.valueAsNumber})}/></label><small>{tr("textureRetentionHelp")}</small><button type="button" disabled={busy} onClick={()=>patch({halo:undefined,textureRetention:undefined})}>{tr("opticsReset")}</button></EnvironmentDisclosure>

     <label>{tr("switchStyle")}<select value={draft.switchStyle??"auto"} onChange={e=>patch({switchStyle:e.target.value==="auto"?undefined:e.target.value as LightSwitchStyle})}><option value="auto">{tr("switchAuto")} — {tr("switch."+lightSwitchStyle({...draft,switchStyle:undefined}))}</option>{LIGHT_SWITCH_STYLES.map(style=><option key={style} value={style}>{tr("switch."+style)}</option>)}</select></label><small>{tr("switchTransitionHelp")}</small>
     <strong>{tr("animationPresets")}</strong><small>{tr("animationPresetHelp")}</small>
     <div className="env-preset-grid" role="group" aria-label={tr("animationPresets")}>{LIGHT_ANIMATIONS.map(key=><button type="button" key={key} aria-pressed={draft.animation===key} className={draft.animation===key?"env-primary":""} disabled={busy} onClick={()=>patch(animationPreset(key))}><span>{tr(key)}</span></button>)}</div>
     <label><input type="checkbox" checked={draft.day===true} onChange={e=>patch({day:e.target.checked})}/>{tr("day")}</label><small>{tr("dayHelp")}</small><small role="status">{tr("operating."+lightOperatingState(draft,daytime))}</small>
     <EnvironmentDisclosure label={tr("advanced")}>
      {draft.animation!=="steady"&&<><label>{tr("animationStrength")} · {draft.animationStrength??100}%<input type="range" min={0} max={100} step={5} value={draft.animationStrength??100} onChange={e=>patch({animationStrength:e.target.valueAsNumber})}/></label>
      <label>{tr("animationSpeed")} · ×{draft.animationSpeed??1}<input type="range" min={.25} max={3} step={.25} value={draft.animationSpeed??1} onChange={e=>patch({animationSpeed:e.target.valueAsNumber})}/></label></>}
     </EnvironmentDisclosure>
     </EditorGroup>
     <EditorGroup show={editorTab==="lightFx"}>
      <strong>{tr("fxTitle")}</strong><EnvironmentDisclosure label={t("environment.ui.details")}><small>{tr("fxHelp")}</small><small>{tr("fxBudgetHelp")}</small><small>{tr("fxCollisionHelp")}</small></EnvironmentDisclosure>
      <small>{tr("fxMultipleHelp")} ({lightEffects(draft).length}/{MAX_LIGHT_FX})</small><div className="core-ws-actions"><button type="button" disabled={busy||!lightEffects(draft).length} onClick={()=>patch(lightFxFields(lightEffects(draft).map(f=>({...f,enabled:true}))))}>{tr("fxEnableAll")}</button><button type="button" disabled={busy||!lightEffects(draft).length} onClick={()=>patch(lightFxFields(lightEffects(draft).map(f=>({...f,enabled:false}))))}>{tr("fxDisableAll")}</button></div>
      {editorTab==="lightFx"&&<EnvironmentDisclosure label={tr("addFxCatalog")}><label>{tr("presetFamily")}<select value={fxFamily} onChange={e=>setFxFamily(e.target.value)}><option value="all">{tr("filterAll")}</option>{Object.keys(FX_FAMILIES).map(f=><option key={f} value={f}>{tr("family."+f)}</option>)}</select></label>{Object.entries(FX_FAMILIES).filter(([f])=>fxFamily==="all"||f===fxFamily).map(([f,kinds])=><div key={f} className="env-light-catalog"><strong>{tr("family."+f)}</strong><div className="env-preset-grid" role="group" aria-label={tr("family."+f)}>{kinds.map(kind=><button type="button" disabled={busy||lightEffects(draft).some(f=>f.kind===kind)||lightEffects(draft).length>=MAX_LIGHT_FX} key={kind} aria-pressed={lightEffects(draft).some(f=>f.kind===kind)} className={lightEffects(draft).some(f=>f.kind===kind)?"env-primary":""} onClick={()=>patch(lightFxFields([...lightEffects(draft),{kind,enabled:true}]))}><span className="env-light-swatch" style={{background:LIGHT_FX_PRESETS[kind].color}}/><span>{tr("fx."+kind)}</span></button>)}</div></div>)}</EnvironmentDisclosure>}
      {editorTab==="lightFx"&&lightEffects(draft).map(fx=>{const settings=lightFxSettings(fx,draft.color),change=(value:Partial<LightFx>)=>patch(lightFxFields(lightEffects(draft).map(f=>f.kind===fx.kind?{...f,...value}:f)));return <div key={fx.kind} className="env-item env-light-fx-card"><div className="env-item-heading"><strong>{tr("fx."+fx.kind)}</strong></div><div className="core-ws-actions"><label><input type="checkbox" checked={fx.enabled} onChange={e=>change({enabled:e.target.checked})}/>{tr("fxEnabled")}</label><button type="button" disabled={busy} onClick={()=>patch(lightFxFields(lightEffects(draft).filter(f=>f.kind!==fx.kind)))}><Trash2 size={14}/>{tr("fxRemove")}</button></div><EnvironmentDisclosure label={tr("fxIndividualSettings")}>
       <div className="env-diagram-card"><AngleDiagram areaKind={areaProjection(draft.projection)?draft.projection:draft.projection==="wall"&&draft.length!==undefined?"windowBeam":undefined} areaRatio={areaProjection(draft.projection)||draft.projection==="wall"&&draft.length!==undefined?(draft.length??0)/Math.max(.1,draft.outer):undefined} lineRatio={draft.projection==="line"?(draft.length??0)/Math.max(.1,draft.outer):undefined} angle={draft.shape==="circle"?360:draft.coneAngle} offset={draft.direction} ratio={draft.outer>0?draft.bright/draft.outer:0} color={draft.color} fxRatio={settings.radius/100} fxColor={settings.color}/><div><strong>{tr("fxRadius")}</strong><small>{Math.round(draft.outer*settings.radius/10)/10} {tr(draft.unit)}</small><small>{tr("fxRadiusHelp")}</small></div></div>
       {(["density","speed","size","radius","intensity"] as const).map(key=><label key={key}>{tr("fxSetting."+key)} · {settings[key]}%<input type="range" min={key==="radius"||key==="size"?10:0} max={100} step={5} value={settings[key]} onChange={e=>change({[key]:e.target.valueAsNumber})}/></label>)}
       {lightFxAirflow(fx.kind)&&<EnvironmentDisclosure label={tr("fxAirTitle")}><small>{tr("fxAirHelp")}</small><label><input type="checkbox" checked={settings.followWeather} onChange={e=>change({followWeather:e.target.checked?true:undefined})}/>{tr("fxFollowWeather")}</label>{settings.followWeather&&<small>{tr("fxFollowWeatherHelp")}</small>}<label>{tr("fxAirStrength")} · {settings.airStrength}%<input type="range" min={0} max={100} step={5} disabled={settings.followWeather} value={settings.airStrength} onChange={e=>change({airStrength:e.target.valueAsNumber})}/></label><label>{tr("fxAirDirection")} · {settings.airDirection}°<input type="range" min={0} max={359} step={1} disabled={settings.followWeather} value={settings.airDirection} onChange={e=>change({airDirection:e.target.valueAsNumber})}/></label><label>{tr("fxTurbulence")} · {settings.turbulence}%<input type="range" min={0} max={100} step={5} value={settings.turbulence} onChange={e=>change({turbulence:e.target.valueAsNumber})}/></label></EnvironmentDisclosure>}
       <label><input type="checkbox" checked={fx.color===undefined} onChange={e=>change({color:e.target.checked?undefined:LIGHT_FX_PRESETS[fx.kind].color})}/>{tr("fxLinkedColor")}</label>
       {fx.color!==undefined&&<label>{tr("color")} <input type="color" value={settings.color} onChange={e=>change({color:e.target.value})}/></label>}
       <button type="button" onClick={()=>change({color:LIGHT_FX_PRESETS[fx.kind].color})}>{tr("fxPresetColor")}</button>
       <button type="button" onClick={()=>patch(lightFxFields(lightEffects(draft).map(f=>f.kind===fx.kind?{kind:fx.kind,enabled:fx.enabled}:f)))}>{tr("fxReset")}</button>
      </EnvironmentDisclosure></div>;})}
     </EditorGroup>
     <EditorGroup show={editorTab==="rules"}>
     <div className="env-item"><strong><Eye size={16}/> {tr("sourceVision")}</strong><small>{tr("sourceVisionIndependent")}</small><small>{tr("sourceVisionRoomHelp")}</small>
     <label>{tr("sourceVisionAudience")}<select disabled={!lightVisionEligible(draft)} value={draft.vision??""} onChange={e=>{const v=e.target.value;if(v==="all"&&!window.confirm(tr("sourceVisionConfirm")))return;patch({vision:v==="gm"||v==="all"||v==="owner"?v:undefined});}}><option value="">{tr("sourceVision.off")}</option><option value="gm">{tr("sourceVision.gm")}</option>{linkedLightToken(draft.anchor)&&<option value="owner">{tr("sourceVision.owner")}</option>}<option value="all">{tr("sourceVision.all")}</option></select></label><small>{tr(lightVisionEligible(draft)?movingProjection(draft.projection)?"sourceVisionMovingHelp":extendedLightVision(draft)?"sourceVisionExtendedHelp":"sourceVisionHelp":"sourceVisionUnavailable")}</small>
     {!lightVisionEligible(draft)&&!draft.walls&&<button type="button" disabled={busy} onClick={()=>patch({walls:true})}>{tr("sourceVisionEnableWalls")}</button>}
     {!lightVisionEligible(draft)&&draft.zoneId&&<small>{tr("sourceVisionZoneBlock")}</small>}
     {draft.vision&&<><small role="status">{JSON.stringify(draft)!==JSON.stringify(editBase.current)?tr("sourceVisionPending"):!draft.enabled||lightOperatingState(draft,daytime)!=="on"?tr("sourceVisionStandby"):!architecture?.native||!architecture.playerVision||architecture.autoVision===false?tr("sourceVisionSceneOff"):nativeStatus?.state==="active"&&(nativeStatus.directSources?.[draft.id]??0)>0?tr("sourceVisionRendered")+" · "+nativeStatus.directSources![draft.id]:nativeStatus?.roomBlocked?.includes(draft.id)?tr("sourceVisionRoomHelp"):tr("sourceVisionNotRendered")+(nativeStatus?" · "+t("environment.playerEngine.state."+nativeStatus.state):"")}</small>
     {(!architecture?.native||!architecture.playerVision||architecture.autoVision===false||nativeStatus?.state==="fog"||nativeStatus?.state==="mixed"&&!architecture?.nativeLighting)&&<button type="button" disabled={busy} onClick={()=>void startSourceVision()}>{tr("sourceVisionStart")}</button>}</>}
     </div><div className="env-item"><strong>{tr("mechanicalLighting")}</strong><small>{tr("realIlluminationHelp")}</small></div>
      <label>{tr("zoneLimit")}<select value={draft.zoneId??""} onChange={e=>patch({zoneId:e.target.value||undefined})}><option value="">{tr("wholeScene")}</option>{zones.zones.map(z=><option key={z.id} value={z.id}>{z.name}{z.enabled?"":" · "+t("environment.solar.off")}</option>)}{draft.zoneId&&!zones.zones.some(z=>z.id===draft.zoneId)&&<option value={draft.zoneId}>{tr("missingZone")}</option>}</select></label>
      <small>{tr("zoneHelp")}</small>
     <label><input type="checkbox" checked={draft.walls} onChange={e=>patch({walls:e.target.checked})}/> {tr("walls")}</label>
     </EditorGroup>
     <EditorActions busy={busy} onSave={commit} onCancel={cancelEdit}/>
    </>:<div className="core-ws-actions"><button type="button" aria-pressed={l.enabled} className={l.enabled?"env-primary":""} disabled={busy} onClick={()=>void save(old=>old.lights.some(x=>x.id===l.id&&x.enabled===l.enabled)?{...old,lights:old.lights.map(x=>x.id===l.id?{...x,enabled:!x.enabled}:x)}:null)}>{tr(l.enabled?"switchOff":"switchOn")}</button><button type="button" disabled={busy||l.anchor.kind==="shape"} onClick={()=>void openMap(l.id)}><MousePointer2 size={14}/>{tr("mapEdit")}</button><button type="button" disabled={busy} onClick={()=>openEditor(l,"general")}><Pencil size={14}/>{tr("edit")}</button><button type="button" disabled={busy} onClick={()=>openEditor(l,"rules")}><Eye size={14}/>{tr("sourceVisionShort")}</button>{l.anchor.kind!=="shape"&&<EnvironmentDisclosure label={tr("linkTitle")}><small>{tr("linkHelp")}</small><div className="core-ws-actions"><button type="button" disabled={busy} onClick={()=>void linkExisting(l,"follow")}>{tr("linkFollow")}</button><button type="button" disabled={busy} onClick={()=>void linkExisting(l,"remote")}>{tr("linkRemote")}</button>{linkedLightToken(l.anchor)&&<button type="button" disabled={busy} onClick={()=>void linkExisting(l,"detach")}>{tr("unlink")}</button>}</div></EnvironmentDisclosure>}<button type="button" className="core-ws-danger" disabled={busy} onClick={()=>{if(window.confirm(tr("confirm")))void save(old=>({...old,lights:old.lights.filter(x=>x.id!==l.id)}));}}><Trash2 size={14}/>{tr("delete")}</button></div>}
   </div>)}
  </>}
  {status&&<p role="status">{tr(status)}</p>}<EnvironmentDisclosure label={t("environment.ui.details")}><p>{tr("limit")}</p><p>{tr("note")}</p></EnvironmentDisclosure>
 </section>;
}
