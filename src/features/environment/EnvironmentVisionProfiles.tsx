import {elevationOf,VISION_ELEVATIONS} from "./architectureElevationModel";
import {useEnvironmentDraft} from "./EnvironmentDraftGuard";
import {Eye,Save,MousePointer2,Sun,Moon,EyeOff,Stars,UserRound} from "lucide-react";
import {EnvironmentVisionComparison} from "./EnvironmentVisionComparison";
import {EnvironmentConditionMonitor} from "./EnvironmentConditionMonitor";
import {EnvironmentNativeVisionPilot} from "./EnvironmentNativeVisionPilot";
import {EnvironmentSmokeReview} from "./EnvironmentSmokeReview";
import {EditorTabs,EditorGroup,AngleDiagram} from "./EnvironmentEditorUi";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {useEffect,useMemo,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneMetadata,subscribeSceneReady,subscribeSceneItems,subscribePlayerChange} from "../../core/obr/sdkEvents";
import type {VisionSystem} from "./environmentModel";
import {effectiveVisionProfile,visualConditions,smokeVisionAdvice} from "./visionConditionModel";
import {planNativeObserver} from "./nativeVisionEngineModel";
import {sensesFor,defaultVision,parseVision,diagnoseVision,diagnoseVisionOverview,rulesAmbientAt,type VisionProfile,type VisionField,type TemporaryVision,type RulesAmbient} from "./visionProfileModel";
import {localFogSignature} from "./fogCompatibilityService";
import {readVisionSnapshot,playerVisionCards,writeVisionProfile,writeRulesAmbient,type VisionSnapshot} from "./visionProfileService";
import {playerVisionFocus,playerVisionMapFocus,summarizePlayerVision} from "./playerVisionModel";
import {parseVisionPreview,VISION_PREVIEW_KEY,PREVIEW_MAX_CELLS,PREVIEW_DEFAULT_CELLS} from "./visionPreviewModel";
import {convertGridToFeet,parseGridScale} from "../range/services/rangeUnits";
const VISION_EDITOR_TABS=["profile","perception","integration"] as const;
const SENSE_ICONS={normal:Sun,lowLight:Eye,darkvision:Moon,greaterDarkvision:Stars} as const;
export function EnvironmentVisionProfiles({obr,gm,system}:{obr:ObrReadyState;gm:boolean;system:VisionSystem}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.profiles."+key);
 const [editorTab,setEditorTab]=useState<typeof VISION_EDITOR_TABS[number]>("profile");
 const [snapshot,setSnapshot]=useState<VisionSnapshot|null>(null),[observer,setObserver]=useState(""),[target,setTarget]=useState("");
 const [draft,setDraft]=useState<VisionProfile|null>(null),[ambientDraft,setAmbientDraft]=useState<RulesAmbient>("auto");
 const [status,setStatus]=useState(""),[busy,setBusy]=useState(false),[magic,setMagic]=useState(false),[seeInvisible,setSeeInvisible]=useState(false),[applyConcealment,setApplyConcealment]=useState(false);
 const [showOverview,setShowOverview]=useState(false),[ignoreZoneDarkness,setIgnoreZoneDarkness]=useState(false);
 const [playerFocus,setPlayerFocus]=useState("");
 const [previewToken,setPreviewToken]=useState(""),[previewSurface,setPreviewSurface]=useState(false),[previewCells,setPreviewCells]=useState<number|undefined>(undefined);
 const epoch=useRef(0),editing=useRef<{id:string;profile:VisionProfile}|null>(null),refreshRef=useRef<()=>void>(()=>{});
 const roleRef=useRef(gm);roleRef.current=gm;
 useEffect(()=>{
  setSnapshot(null);setPlayerFocus("");setObserver("");setTarget("");setDraft(null);editing.current=null;setMagic(false);setShowOverview(false);setSeeInvisible(false);setApplyConcealment(false);setIgnoreZoneDarkness(false);setStatus("");
  if(!obr.isAvailable||!obr.isReady)return;
  let playerIdentity="",cardSignature="";
  let live=true,rev=0,timer:ReturnType<typeof setTimeout>|undefined,running=false,dirty=false;
  const refresh=()=>{
   dirty=true;if(running||timer!==undefined)return;
   timer=setTimeout(()=>{timer=undefined;void flush();},100);
  };
  const flush=async()=>{
   if(!live||running||!dirty)return;dirty=false;running=true;
   const scene=epoch.current,room=OBR.room.id,request=++rev,current=()=>live&&scene===epoch.current&&room===OBR.room.id&&request===rev;
   try{
    const next=await readVisionSnapshot(system,current);
    if(current()){
     if(next&&!next.gm){playerIdentity=next.playerId;cardSignature=JSON.stringify(next.tokens.map(({nativeSignal,...card})=>card));}
     setSnapshot(next&&next.gm===roleRef.current?next:null);
    }
   }
   catch{if(current()){setSnapshot(null);setStatus("error");}}
   finally{running=false;if(dirty&&live)refresh();}
  };
  const reset=()=>{epoch.current++;rev++;playerIdentity="";cardSignature="";setPlayerFocus("");setSnapshot(null);setObserver("");setTarget("");setDraft(null);editing.current=null;setMagic(false);setShowOverview(false);setSeeInvisible(false);setApplyConcealment(false);setIgnoreZoneDarkness(false);refresh();};
  let playerRole:string|undefined,playerId:string|undefined;
  let localSeen="";
  const offs=[OBR.scene.local.onChange(items=>{const sig=localFogSignature(items);if(sig!==localSeen){localSeen=sig;refresh();}}),subscribeSceneReady(reset),subscribeSceneMetadata(refresh),subscribeSceneItems(items=>{
   if(gm){refresh();return;}
   if(!playerIdentity){rev++;setSnapshot(null);refresh();return;}
   const next=JSON.stringify(playerVisionCards(items,playerIdentity,system));
   if(next!==cardSignature){cardSignature=next;rev++;setSnapshot(null);refresh();}
  }),OBR.scene.grid.onChange(refresh),subscribePlayerChange(player=>{if(player.role!==playerRole||player.id!==playerId){playerRole=player.role;playerId=player.id;reset();}})];
  refreshRef.current=refresh;refresh();
  return()=>{live=false;epoch.current++;rev++;if(timer!==undefined)clearTimeout(timer);offs.forEach(off=>off());refreshRef.current=()=>{};};
 },[obr.isAvailable,obr.isReady,gm,system]);
 useEffect(()=>{
  if(!gm||!obr.isAvailable||!obr.isReady){setPreviewToken("");setPreviewSurface(false);return;}
  const sync=()=>{try{const p=parseVisionPreview(localStorage.getItem(VISION_PREVIEW_KEY));setPreviewToken(p?.room===OBR.room.id?p.token:"");setPreviewSurface(p?.room===OBR.room.id&&p.surface===true);setPreviewCells(p?.room===OBR.room.id?p.cells:undefined);}catch{setPreviewToken("");setPreviewSurface(false);}};
  const onStorage=(e:StorageEvent)=>{if(e.key===null||e.key===VISION_PREVIEW_KEY)sync();};
  window.addEventListener("storage",onStorage);const off=subscribeSceneReady(()=>{setPreviewToken("");setPreviewSurface(false);});sync();
  return()=>{window.removeEventListener("storage",onStorage);off();};
 },[gm,obr.isAvailable,obr.isReady]);
 const scene=gm&&snapshot?.gm?snapshot.scene:null;
 const compatibility=gm&&snapshot?.gm?snapshot.compatibility:null;
 const tokens=gm&&snapshot?.gm?snapshot.tokens:[];
 const playerTokens=!gm&&snapshot&&!snapshot.gm?snapshot.tokens:[];
 const nativePlans=scene?tokens.filter(token=>token.assignment?.playerId).map(token=>({token,plan:planNativeObserver({observer:token,viewerId:token.assignment!.playerId!,system,grid:scene.grid,ambient:rulesAmbientAt(scene.ambient,scene.solar,scene.zones,token.position),mixedLight:scene.zones.zones.some(z=>z.enabled)||scene.lights.sources.length>0||scene.lights.skipped>0})})):[];
 const activePlayerId=playerVisionFocus(playerTokens,playerFocus);
 const playerSummary=summarizePlayerVision(playerTokens,system);
 const choosePlayerMap=async()=>{const generation=epoch.current,room=OBR.room.id;try{
  const selection=await OBR.player.getSelection();
  if(generation!==epoch.current||room!==OBR.room.id||roleRef.current)return;
  const id=playerVisionMapFocus(playerTokens,selection);if(id){setPlayerFocus(id);setStatus("");}else setStatus("playerSelectOwn");
 }catch{setStatus("error");}};
 // Focus never grants access; it is intersected with the current allowed cards on every render.
 useEffect(()=>{if(playerFocus&&snapshot&&!snapshot.gm&&!playerTokens.some(t=>t.id===playerFocus))setPlayerFocus("");},[playerFocus,snapshot,playerTokens]);
 const source=tokens.find(x=>x.id===observer),destination=tokens.find(x=>x.id===target);
 const togglePreview=(id:string,surface=previewSurface,cells:number|null|undefined=previewCells)=>{if(!gm||!scene)return;try{if(id){localStorage.setItem(VISION_PREVIEW_KEY,JSON.stringify({room:OBR.room.id,token:id,...(surface?{surface:true}:{}),...(cells==null?{}:{cells})}));}else localStorage.removeItem(VISION_PREVIEW_KEY);setPreviewToken(id);setPreviewSurface(!!id&&surface);setPreviewCells(id?cells??undefined:undefined);}catch{setStatus("error");}};
 const sourceEffects=source?effectiveVisionProfile(source.profile,source.conditions,system):null;
 const advice=source?smokeVisionAdvice(source.profile,source.conditions,system):null;
 const targetEffects=destination?visualConditions(system,destination.conditions):null;
 useEffect(()=>{setSeeInvisible(false);setApplyConcealment(false);setIgnoreZoneDarkness(false);},[observer,target]);
 useEffect(()=>{const expires=scene?.contextExpiresAt;if(!expires)return;const tick=setTimeout(()=>refreshRef.current(),Math.max(1,expires-Date.now()+15));return()=>clearTimeout(tick);},[scene?.contextExpiresAt]);
 const savedAmbient=scene?.baseAmbient;
 useEffect(()=>{setAmbientDraft(savedAmbient??"auto");},[savedAmbient]);
 const selectObserver=(id:string)=>{if(busy)return;if(draft&&editing.current&&JSON.stringify(draft)!==JSON.stringify(editing.current.profile)&&!window.confirm(t("environment.editor.discard")))return;setObserver(id);setEditorTab("profile");const item=tokens.find(x=>x.id===id);setDraft(item?{...item.profile}:null);editing.current=item?{id,profile:item.profile}:null;setStatus("");};
 const chooseMap=async()=>{const generation=epoch.current,room=OBR.room.id;try{const selection=await OBR.player.getSelection();if(generation===epoch.current&&room===OBR.room.id&&selection?.length===1)selectObserver(selection[0]);}catch{setStatus("error");}};
 const save=async(reset=false)=>{
  if(!gm||busy||!source||!draft||editing.current?.id!==source.id)return;
  const expected=editing.current.profile,valid=reset?null:parseVision(draft,system);
  if(!reset&&!valid){setStatus("error");return;}
  const generation=epoch.current,room=OBR.room.id,current=()=>roleRef.current&&generation===epoch.current&&room===OBR.room.id;
  setBusy(true);setStatus("");
  try{const ok=await writeVisionProfile(source.id,system,expected,valid,current);if(current()){setStatus(ok?"saved":"error");if(ok){const value=valid??defaultVision();setDraft(value);editing.current={id:source.id,profile:value};refreshRef.current();}}}
  catch{if(current())setStatus("error");}finally{setBusy(false);}
 };
 const saveAmbient=async()=>{
  if(!gm||busy||!scene)return;const generation=epoch.current,room=OBR.room.id,current=()=>roleRef.current&&generation===epoch.current&&room===OBR.room.id;
  setBusy(true);try{const ok=await writeRulesAmbient(ambientDraft,current);if(current()){setStatus(ok?"ambientSaved":"error");refreshRef.current();}}catch{if(current())setStatus("error");}finally{setBusy(false);}
 };
 const diagnosis=scene&&source&&destination&&source.id!==destination.id?diagnoseVision({system,profile:source.profile,observer:source.position,observerRotation:source.rotation,target:destination.position,magicalDarkness:magic,ignoreZoneDarkness,observerConditions:source.conditions,targetConditions:destination.conditions,seeInvisible,applyConcealment,...scene}):null;
 const overview=useMemo(()=>gm&&editorTab==="perception"&&showOverview&&scene&&source&&source.visible?diagnoseVisionOverview({system,profile:source.profile,observer:source.position,observerRotation:source.rotation,magicalDarkness:false,observerConditions:source.conditions,...scene},source.id,tokens):null,[gm,editorTab,showOverview,scene,source,system,tokens]);
 const light=(value:string|null)=>value===null?tr("unknown"):t("environment.light."+value);
 const feet=diagnosis&&Number.isFinite(diagnosis.distance)&&scene&&scene.grid.dpi>0?convertGridToFeet(diagnosis.distance/scene.grid.dpi,parseGridScale(scene.grid.rawScale)):undefined;
 const patch=(p:Partial<VisionProfile>)=>setDraft(old=>old?{...old,...p}:null);
 const patchField=(p:Partial<VisionField>)=>setDraft(old=>old?{...old,field:{angle:360,offset:0,...old.field,...p}}:null);
 const patchTemporary=(p:Partial<TemporaryVision>)=>setDraft(old=>old?.temporary?{...old,temporary:{...old.temporary,...p}}:old);
 const conditionLabels=(ids:string[])=>ids.length?ids.map(id=>tr("conditions."+id)).join(", "):tr("noConditions");
 useEnvironmentDraft(gm&&(!!draft&&!!editing.current&&JSON.stringify(draft)!==JSON.stringify(editing.current.profile)||savedAmbient!==undefined&&ambientDraft!==savedAmbient),busy);
 return <section className="core-ws-surface core-ws-section">
  <h2><Eye size={16} aria-hidden="true"/>{tr("title")}</h2>
  {!gm?<><p>{tr("own")}</p>{!snapshot?<p role="status">{t("environment.loading")}</p>:!playerTokens.length?<p>{tr("noOwn")}</p>:<>
   <div className="env-item"><strong>{tr("playerSummary")} ({playerSummary.total})</strong><dl>
    <dt>{tr("knownBlind")}</dt><dd>{playerSummary.blind}</dd>
    <dt>{tr("knownDazzled")}</dt><dd>{playerSummary.dazzled}</dd>
    <dt>{tr("knownNoPenalty")}</dt><dd>{playerSummary.noKnownPenalty}</dd>
    <dt>{tr("native.detected")}</dt><dd>{playerSummary.localLightDetected}</dd>
    <dt>{tr("native.unknown")}</dt><dd>{playerSummary.localLightUnknown}</dd>
   </dl></div>
   {playerTokens.length>1&&<><label>{tr("playerFocus")} <select value={activePlayerId} onChange={e=>{setPlayerFocus(e.target.value);setStatus("");}}><option value="">{tr("playerAll")}</option>{playerTokens.map(token=><option key={token.id} value={token.id}>{token.name}</option>)}</select></label><button type="button" onClick={()=>void choosePlayerMap()}><MousePointer2 size={14}/>{tr("selected")}</button></>}
   {playerTokens.filter(token=>!activePlayerId||token.id===activePlayerId).map(token=>{
   const known=effectiveVisionProfile(token.profile,token.conditions,system);
   return <div className="env-item" key={token.id}><strong>{token.name}</strong><dl>
    <dt>{tr("effectiveSense")}</dt><dd>{t("environment.sense."+token.profile.sense)}{system==="DND5E"&&token.profile.sense==="darkvision"?" · "+token.profile.range+" "+t("environment.lights."+token.profile.unit):""}</dd>
    {token.profile.field&&<><dt>{tr("fieldTitle")}</dt><dd>{token.profile.field.angle}° · {token.profile.field.limit?token.profile.field.limit.value+" "+t("environment.lights."+token.profile.field.limit.unit):tr("fieldUnlimited")}</dd></>}
    <dt>{t("environment.architecture.observerElevation")}</dt><dd>{elevationOf(token.profile)}</dd>
    <dt>{tr("knownState")}</dt><dd>{tr(known.effective.blinded?"knownBlind":known.state.dazzled?"knownDazzled":"knownNoPenalty")}</dd>
    <dt>{tr("statEffects")}</dt><dd>{conditionLabels(known.state.ids)}</dd>
    <dt>{tr("nativeSignal")}</dt><dd>{tr("native."+token.nativeSignal)}</dd>
   </dl></div>;
  })}<p className="core-ws-muted">{tr("playerFocusHelp")}</p></>}<p className="core-ws-muted">{tr("playerNativeHelp")}</p></>:<>
   <p>{tr("help")}</p>
   {!scene?<p>{t("environment.render.noScene")}</p>:<>
    <EnvironmentDisclosure label={tr("ambient")}>
    <label>{tr("ambient")} <select value={ambientDraft} onChange={e=>setAmbientDraft(e.target.value as RulesAmbient)}>{(["auto","bright","dim","dark"] as const).map(x=><option key={x} value={x}>{x==="auto"?tr(x):light(x)}</option>)}</select></label>
    <button type="button" disabled={busy} onClick={()=>void saveAmbient()}>{tr("ambientSave")}</button>
    </EnvironmentDisclosure>
    <EnvironmentDisclosure label={t("environment.conditionSync.title")}><EnvironmentConditionMonitor tokens={tokens} system={system} onSelect={id=>selectObserver(id)}/></EnvironmentDisclosure>
    <EnvironmentDisclosure label={t("environment.nativeEngine.title")}><p>{t("environment.nativeEngine.help")}</p>{!nativePlans.length?<small>{t("environment.nativeEngine.noObservers")}</small>:nativePlans.map(({token,plan})=><p key={token.id}><strong>{token.name}</strong> · {plan.ok?`${Math.round(plan.source.radius/scene.grid.dpi*100)/100} ${t("environment.lights.grid")} · ${plan.source.angle}° · ${t("environment.architecture.observerElevation")} ${plan.source.zIndex} · ${t("environment.nativeEngine."+plan.source.render)}`:t("environment.nativeEngine."+plan.reason)}</p>)}</EnvironmentDisclosure>
    <EnvironmentDisclosure label={t("environment.smokeReview.open")}>
     <EnvironmentSmokeReview tokens={tokens} system={system} grid={scene.grid} fog={compatibility?.fog??null} protectedMode={compatibility?.protected??true} selected={source?.id??""} onSelect={id=>{selectObserver(id);}}/>
    </EnvironmentDisclosure>
    <div className="env-item env-observer-picker"><label>{tr("observer")} <select disabled={busy} value={source?.id??""} onChange={e=>selectObserver(e.target.value)}><option value="">{tr("choose")}</option>{tokens.map(x=><option key={x.id} value={x.id}>{x.name}{x.visible?"":" (MJ)"}</option>)}</select></label>
    <button type="button" disabled={busy} onClick={()=>void chooseMap()}><MousePointer2 size={14}/>{tr("selected")}</button></div>
    {previewToken&&<div className="env-item"><p role="status">{tr("previewRequested")} : {tokens.find(x=>x.id===previewToken)?.name??tr("unknown")}</p><label><input type="checkbox" checked={previewSurface} onChange={e=>togglePreview(previewToken,e.target.checked)}/> {tr("previewSurface")}</label><label>{t("environment.comparison.previewRadius")} <select value={previewCells??""} onChange={e=>{const cells=e.target.value?Number(e.target.value):null;togglePreview(previewToken,previewSurface,cells);}}><option value="">{t("environment.comparison.autoRadius")}</option>{[3,6,9,PREVIEW_DEFAULT_CELLS,18,24,PREVIEW_MAX_CELLS].map(n=><option key={n} value={n}>{n} {t("environment.lights.grid")}</option>)}</select></label><small>{t("environment.comparison.previewRadiusHelp")}</small><button type="button" onClick={()=>togglePreview("")}>{tr("previewStop")}</button></div>}
    {source&&draft&&<>
     <div className="env-character-card"><UserRound size={25} aria-hidden="true"/><div><strong>{source.name}</strong><small>{sourceEffects?t("environment.sense."+sourceEffects.effective.sense):t("environment.sense."+source.profile.sense)}</small></div></div>
     <EditorTabs items={VISION_EDITOR_TABS} value={editorTab} onChange={setEditorTab}/>
     <EditorGroup show={editorTab==="profile"}>
     <button type="button" disabled={busy||!source.visible} onClick={()=>togglePreview(previewToken===source.id?"":source.id)}><Eye size={14}/>{tr(previewToken===source.id?"previewStop":"previewStart")}</button>
     <EnvironmentDisclosure label={tr("previewLegend")}><p>{tr("previewHelp")}</p><p>{tr("previewColors")}</p><p>{tr("previewSurfaceHelp")}</p><p>{tr("previewSurfaceColors")}</p></EnvironmentDisclosure>
     {!source.configured&&<small>{tr("default")}</small>}
     <strong>{t("environment.sense")}</strong>
     <div className="env-preset-grid" role="group" aria-label={t("environment.sense")}>{sensesFor(system).map(sense=>{const Icon=SENSE_ICONS[sense];return <button type="button" key={sense} disabled={busy} aria-pressed={draft.sense===sense} onClick={()=>patch({sense})}><Icon size={20}/>{t("environment.sense."+sense)}</button>;})}</div>
     {system==="DND5E"&&draft.sense==="darkvision"?<>
      <label>{t("environment.range")} <input type="number" min={0} max={5000} step={.5} value={Number.isFinite(draft.range)?draft.range:""} onChange={e=>patch({range:e.target.valueAsNumber})}/></label>
      <label>{tr("rangeUnit")} <select value={draft.unit} onChange={e=>patch({unit:e.target.value as VisionProfile["unit"]})}>{(["feet","meters","grid"] as const).map(x=><option key={x} value={x}>{t("environment.lights."+x)}</option>)}</select></label>
     </>:<small>{tr("unlimited")}</small>}
     <label>{t("environment.architecture.observerElevation")} <select disabled={busy} value={elevationOf(draft)} onChange={e=>patch({elevation:Number(e.target.value)||undefined})}>{VISION_ELEVATIONS.map(n=><option key={n} value={n}>{n===0?t("environment.architecture.ground"):n}</option>)}</select></label><small>{t("environment.architecture.observerElevationHelp")}</small>
     <label><input type="checkbox" checked={draft.blinded} onChange={e=>patch({blinded:e.target.checked})}/> {tr("blind")}</label>
     {sourceEffects&&<div className="env-item env-condition-monitor"><strong>{t("environment.conditionSync.effectiveSaved")}</strong><div className="env-character-card">{sourceEffects.effective.blinded?<EyeOff size={22}/>:<Eye size={22}/>}<div><strong>{t("environment.sense."+sourceEffects.effective.sense)}</strong><small>{tr(sourceEffects.effective.blinded?"knownBlind":sourceEffects.state.dazzled?"knownDazzled":"knownNoPenalty")}</small></div></div><p>{tr("statEffects")} : {conditionLabels(sourceEffects.state.ids)}</p>{source.profile.temporary&&<small>{tr(sourceEffects.temporaryActive?"temporaryActive":"temporaryInactive")}</small>}<small>{t("environment.conditionSync.note")}</small></div>}
     <EnvironmentDisclosure label={tr("fieldTitle")}>
      <div className="env-diagram-card"><AngleDiagram angle={draft.field?.angle??360} offset={draft.field?.offset??0} ratio={0}/><div><strong>{Number.isFinite(draft.field?.angle??360)?draft.field?.angle??360:"—"}°</strong><small>{t("environment.editor.diagram")}</small><small>{tr("fieldHelp")}</small></div></div>
      <label>{tr("fieldAngle")} <select disabled={busy} value={draft.field?.angle??360} onChange={e=>patchField({angle:Number(e.target.value)})}>{Array.from(new Set([360,270,180,120,90,60,draft.field?.angle??360])).sort((a,b)=>b-a).map(n=><option key={n} value={n}>{n}°</option>)}</select></label>
      <label>{tr("fieldCustomAngle")} <input disabled={busy} type="number" min={5} max={360} step={.5} value={draft.field?Number.isFinite(draft.field.angle)?draft.field.angle:"":360} onChange={e=>patchField({angle:e.target.valueAsNumber})}/></label>
      {(draft.field?.angle??360)<360&&<label>{tr("fieldOffset")} <input disabled={busy} type="number" min={0} max={360} step={1} value={Number.isFinite(draft.field?.offset)?draft.field?.offset:""} onChange={e=>patchField({offset:e.target.valueAsNumber})}/></label>}
      <label><input disabled={busy} type="checkbox" checked={!!draft.field?.limit} onChange={e=>patchField({limit:e.target.checked?{value:60,unit:"feet"}:undefined})}/> {tr("fieldLimit")}</label>
      {draft.field?.limit&&<>
       <label>{tr("fieldDistance")} <input disabled={busy} type="number" min={0} max={5000} step={.5} value={Number.isFinite(draft.field.limit.value)?draft.field.limit.value:""} onChange={e=>patchField({limit:{...draft.field!.limit!,value:e.target.valueAsNumber}})}/></label>
       <label>{tr("rangeUnit")} <select disabled={busy} value={draft.field.limit.unit} onChange={e=>patchField({limit:{...draft.field!.limit!,unit:e.target.value as VisionProfile["unit"]}})}>{(["feet","meters","grid"] as const).map(x=><option key={x} value={x}>{t("environment.lights."+x)}</option>)}</select></label>
      </>}
      <button type="button" disabled={busy||!draft.field} onClick={()=>patch({field:undefined})}>{tr("fieldReset")}</button>
     </EnvironmentDisclosure>
     <EnvironmentDisclosure label={t("environment.ui.temporaryVision")}>
     <label><input type="checkbox" checked={!!draft.temporary} disabled={busy} onChange={e=>patch({temporary:e.target.checked?{sense:draft.sense,range:draft.range,unit:draft.unit}:undefined})}/> {tr("temporaryEnabled")}</label>
     {draft.temporary&&<>
      <label>{tr("temporary")} <select value={draft.temporary.sense} disabled={busy} onChange={e=>patchTemporary({sense:e.target.value as TemporaryVision["sense"]})}>{sensesFor(system).map(x=><option key={x} value={x}>{t("environment.sense."+x)}</option>)}</select></label>
      {system==="DND5E"&&draft.temporary.sense==="darkvision"&&<>
       <label>{t("environment.range")} <input type="number" min={0} max={5000} step={.5} value={Number.isFinite(draft.temporary.range)?draft.temporary.range:""} onChange={e=>patchTemporary({range:e.target.valueAsNumber})}/></label>
       <label>{tr("rangeUnit")} <select value={draft.temporary.unit} onChange={e=>patchTemporary({unit:e.target.value as TemporaryVision["unit"]})}>{(["feet","meters","grid"] as const).map(x=><option key={x} value={x}>{t("environment.lights."+x)}</option>)}</select></label>
      </>}
      <label>{tr("temporaryLink")} <select value={draft.temporary.conditionInstanceId??""} onChange={e=>patchTemporary({conditionInstanceId:e.target.value||undefined})}><option value="">{tr("temporaryManual")}</option>{draft.temporary.conditionInstanceId&&!source.conditions.some(c=>c.id===draft.temporary?.conditionInstanceId)&&<option value={draft.temporary.conditionInstanceId}>{tr("temporaryInactive")}</option>}{source.conditions.map(c=><option key={c.id} value={c.id}>{t("stats.conditions.catalog."+c.conditionId)}</option>)}</select></label>
      <small>{tr("temporaryHelp")}</small>
     </>}
     </EnvironmentDisclosure>
     <div className="core-ws-actions"><button type="button" className="env-primary" disabled={busy} onClick={()=>void save()}><Save size={14}/>{tr("save")}</button><button type="button" disabled={busy} onClick={()=>void save(true)}>{tr("reset")}</button></div>
     </EditorGroup>
     <EditorGroup show={editorTab==="integration"}>
     <p>{t("environment.smokeReview.integrationHint")}</p>
     {editorTab==="integration"&&<EnvironmentNativeVisionPilot token={source.id} visible={source.visible}/>}
     <EnvironmentDisclosure label={tr("smokeTitle")}>
      <p>{tr("smokeHelp")}</p>
      {compatibility&&<div className="env-item"><strong>{tr("compatStatus")}</strong><dl><dt>{tr("compatProtection")}</dt><dd>{tr(compatibility.protected?"compatProtected":"compatStandard")}</dd><dt>{tr("compatWalls")}</dt><dd>{compatibility.wallsKnown?compatibility.walls??tr("unknown"):tr("unknown")}</dd><dt>{tr("compatLights")}</dt><dd>{compatibility.lights??tr("unknown")}</dd><dt>{tr("compatFog")}</dt><dd>{tr(compatibility.fog===null?"unknown":compatibility.fog?"compatDetected":"compatNotDetected")}</dd></dl><p>{tr("compatCaution")}</p></div>}
      <dl><dt>{tr("nativeSignal")}</dt><dd>{tr("native."+source.nativeSignal)}</dd>
       {advice&&<><dt>{tr("smokeAdvice")}</dt><dd>{tr("smoke."+advice.mode)}{advice.range?" · "+advice.range.value+" "+t("environment.lights."+advice.range.unit):""}</dd></>}
      </dl>
      {source.profile.field&&<p>{tr("fieldSmoke")} {source.profile.field.angle}°{source.profile.field.limit?" · "+source.profile.field.limit.value+" "+t("environment.lights."+source.profile.field.limit.unit):""}</p>}
      {advice?.dazzled&&<p>{tr("smokeDazzled")}</p>}
      <p>{tr("smokeOwnership")}</p><p>{tr("smokeLimits")}</p>
      <a href="https://extensions.owlbear.rodeo/smoke" target="_blank" rel="noreferrer">{tr("smokeDocs")}</a>
     </EnvironmentDisclosure>
     </EditorGroup>
     <EditorGroup show={editorTab==="perception"}>
     <p>{t("environment.editor.savedPerception")}</p>
     <button type="button" disabled={busy||!source.visible} onClick={()=>togglePreview(previewToken===source.id?"":source.id)}><Eye size={14}/>{tr(previewToken===source.id?"previewStop":"previewStart")}</button>
     <h3 className="env-subheading">{tr("overviewTitle")}</h3>
     <label><input type="checkbox" checked={showOverview} onChange={e=>setShowOverview(e.target.checked)}/> {tr("overviewToggle")}</label>
     {showOverview&&<p className="core-ws-muted">{tr("overviewHelp")}</p>}
     {showOverview&&!source.visible&&<p>{tr("overviewHidden")}</p>}
     {overview&&<div className="env-item"><p>{tr("overviewCount")} : {overview.rows.length}/{overview.total}</p>
      {overview.rows.map(row=><p key={row.id}><strong>{tokens.find(x=>x.id===row.id)?.name}</strong> · {light(row.diagnosis.effective)}{row.diagnosis.field!=="open"?" · "+tr("field."+row.diagnosis.field):""}{row.diagnosis.darkness!=="none"?" · "+tr("darkness."+row.diagnosis.darkness):""} · {row.diagnosis.result?t("environment.result."+row.diagnosis.result.visibility)+" · "+t("environment."+row.diagnosis.result.render):tr("unknown")}</p>)}
     </div>}
     <h3 className="env-subheading">{t("environment.ui.diagnosis")}</h3>
     <label>{tr("target")} <select value={destination?.id===source.id?"":destination?.id??""} onChange={e=>setTarget(e.target.value)}><option value="">{tr("choose")}</option>{tokens.filter(x=>x.id!==source.id).map(x=><option key={x.id} value={x.id}>{x.name}{x.visible?"":" (MJ)"}</option>)}</select></label>
     {editorTab==="perception"&&destination?.visible&&destination.id!==source.id&&<EnvironmentVisionComparison key={destination.id} system={system} scene={scene} target={destination} observers={tokens}/>}
     {targetEffects&&<p>{tr("conditionsTarget")} : {conditionLabels(targetEffects.ids)}</p>}
     {targetEffects?.invisible&&<label><input type="checkbox" checked={seeInvisible} onChange={e=>setSeeInvisible(e.target.checked)}/> {tr("seeInvisible")}</label>}
     {system==="PF2E"&&targetEffects?.concealed&&<label><input type="checkbox" checked={applyConcealment} onChange={e=>setApplyConcealment(e.target.checked)}/> {tr("relative")}</label>}
     {!!targetEffects?.relative.length&&<p>{tr("relativeNote")}</p>}
     <label><input type="checkbox" checked={ignoreZoneDarkness} disabled={magic} onChange={e=>setIgnoreZoneDarkness(e.target.checked)}/> {tr("darknessException")}</label>
     <small>{tr("darknessExceptionHelp")}</small>
     <label><input type="checkbox" checked={magic} onChange={e=>setMagic(e.target.checked)}/> {tr("magic")}</label>
     </EditorGroup>
    </>}
    {editorTab==="perception"&&diagnosis&&<div role="status" className="env-item"><div className="env-result-summary"><Eye size={21}/><strong>{diagnosis.result?t("environment.result."+diagnosis.result.visibility):tr("unknown")}</strong></div><dl>
     <dt>{tr("distance")}</dt><dd>{!Number.isFinite(diagnosis.distance)?tr("unknown"):feet===undefined?Math.round(diagnosis.distance)+" px":Math.round(feet*100)/100+" ft"}</dd>
     <dt>{tr("ambient")}</dt><dd>{light(diagnosis.ambient)}</dd>
     <dt>{tr("artificial")}</dt><dd>{light(diagnosis.artificial)}{diagnosis.skipped>0?" · "+tr("skipped")+": "+diagnosis.skipped:""}</dd>
     <dt>{tr("combined")}</dt><dd>{light(diagnosis.effective)}</dd>
     <dt>{tr("darknessTitle")}</dt><dd>{tr("darkness."+diagnosis.darkness)}</dd>
     <dt>{tr("fieldTitle")}</dt><dd>{tr("field."+diagnosis.field)}</dd>
     <dt>{tr("line")}</dt><dd>{tr(diagnosis.blocked===null?"unknown":diagnosis.blocked?"blocked":"open")}</dd>
     <dt>{t("environment.result")}</dt><dd><strong>{diagnosis.result?t("environment.result."+diagnosis.result.visibility)+" · "+t("environment."+diagnosis.result.render):tr("unknown")}</strong></dd>
    </dl>{diagnosis.darkness!=="none"&&<p>{tr(diagnosis.darkness==="path"?"darknessPathNote":diagnosis.darkness==="exception"?"darknessExceptionNote":"darknessNote")}</p>}{diagnosis.ambient===null&&diagnosis.darkness!=="zone"&&diagnosis.darkness!=="manual"&&<p>{tr("ambientUnknown")}</p>}{diagnosis.rangeUnknown&&<p>{tr("rangeUnknown")}</p>}
    {diagnosis.result?.visibility==="concealed"&&system==="PF2E"&&<p>{tr("concealCheck")}</p>}
    {targetEffects?.invisible&&!seeInvisible&&<p>{tr("invisibleNote")}</p>}
    {diagnosis.result?.visibility==="obscured"&&system==="DND5E"&&<p>{tr("disadvantage")}</p>}
    </div>}
   </>}
  </>}
  {status&&<p role="status">{tr(status)}</p>}<p className="core-ws-muted">{tr("note")} {tr("public")}</p>
 </section>;
}
