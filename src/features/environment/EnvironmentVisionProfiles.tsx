import {VISION_ANGLE_PRESETS,VISION_DISTANCE_PRESETS,visionDistancePreset,visionBrightDistance} from "./visionFieldPresets";
import {EnvironmentDetectionTransport} from "./EnvironmentDetectionTransport";
import {EnvironmentDetectionPanel} from "./EnvironmentDetectionPanel";
import {readDetection} from "./creatureDetectionModel";
import {useDetectionLedger} from "./useDetectionLedger";
import {EnvironmentDetectionPreview} from "./EnvironmentDetectionPreview";
import {specialKinds,defaultSpecialSense,MAX_SPECIAL_SENSES,SENSE_PRECISIONS,type SpecialSense,type SpecialSenseKind} from "./specialSenseModel";
import {elevationOf,VISION_ELEVATIONS} from "./architectureElevationModel";
import {useEnvironmentDraft} from "./EnvironmentDraftGuard";
import {Eye,Save,MousePointer2,Sun,Moon,EyeOff,Stars,UserRound,Plus,Settings,Trash2,ArrowLeft} from "lucide-react";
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
import {filterVisionRoster,type VisionRosterFilter} from "./visionInterfaceModel";
import {visionRosterVisibility,visionSceneReady} from "./visionRosterModel";
import {planNativeObserver} from "./nativeVisionEngineModel";
import {sensesFor,defaultVision,newRegisteredVision,visionEnabled,parseVision,diagnoseVision,diagnoseVisionOverview,rulesAmbientAt,type VisionProfile,type VisionField,type TemporaryVision} from "./visionProfileModel";
import {localFogSignature} from "./fogCompatibilityService";
import {readVisionSnapshot,playerVisionCards,writeVisionProfile,registerVisionTokens,type VisionSnapshot} from "./visionProfileService";
import {playerVisionFocus,playerVisionMapFocus,summarizePlayerVision} from "./playerVisionModel";
import {parseVisionPreview,VISION_PREVIEW_KEY,VISION_PREVIEW_STATUS,matchingGmPreviewStatus,type GmPreviewStatus,PREVIEW_MAX_CELLS,PREVIEW_DEFAULT_CELLS} from "./visionPreviewModel";
import {convertGridToFeet,parseGridScale} from "../range/services/rangeUnits";
const VISION_EDITOR_TABS=["profile","perception","integration"] as const;
const SENSE_ICONS={normal:Sun,lowLight:Eye,darkvision:Moon,greaterDarkvision:Stars} as const;
export function EnvironmentVisionProfiles({obr,gm,system}:{obr:ObrReadyState;gm:boolean;system:VisionSystem}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.profiles."+key);
 const ledger=useDetectionLedger(obr,gm,system),detection=ledger.records;
 const [editorTab,setEditorTab]=useState<typeof VISION_EDITOR_TABS[number]>("profile");
 const [snapshot,setSnapshot]=useState<VisionSnapshot|null>(null),[observer,setObserver]=useState(""),[target,setTarget]=useState("");
 const [draft,setDraft]=useState<VisionProfile|null>(null);
 const [status,setStatus]=useState(""),[busy,setBusy]=useState(false),[magic,setMagic]=useState(false),[seeInvisible,setSeeInvisible]=useState(false),[applyConcealment,setApplyConcealment]=useState(false);
 const [showOverview,setShowOverview]=useState(false),[ignoreZoneDarkness,setIgnoreZoneDarkness]=useState(false);
 const [playerFocus,setPlayerFocus]=useState("");
 const [addId,setAddId]=useState("");
 const [rosterSearch,setRosterSearch]=useState(""),[rosterFilter,setRosterFilter]=useState<VisionRosterFilter>("all");
 const [previewToken,setPreviewToken]=useState(""),[previewSurface,setPreviewSurface]=useState(false),[previewCells,setPreviewCells]=useState<number|undefined>(undefined);
 const [previewState,setPreviewState]=useState<{state:GmPreviewStatus;count:number}|null>(null);
 const autoPreview=useRef(false);
 const epoch=useRef(0),editing=useRef<{id:string;profile:VisionProfile}|null>(null),refreshRef=useRef<()=>void>(()=>{});
 const roleRef=useRef(gm);roleRef.current=gm;
 useEffect(()=>{
  autoPreview.current=false;setSnapshot(null);setPlayerFocus("");setObserver("");setTarget("");setDraft(null);editing.current=null;setMagic(false);setShowOverview(false);setSeeInvisible(false);setApplyConcealment(false);setIgnoreZoneDarkness(false);setStatus("");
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
  const reset=()=>{autoPreview.current=false;epoch.current++;rev++;playerIdentity="";cardSignature="";setPlayerFocus("");setSnapshot(null);setObserver("");setTarget("");setDraft(null);editing.current=null;setMagic(false);setShowOverview(false);setSeeInvisible(false);setApplyConcealment(false);setIgnoreZoneDarkness(false);refresh();};
  let playerRole:string|undefined,playerId:string|undefined;
  let localSeen="";
  const offs=[OBR.scene.local.onChange(items=>{const sig=localFogSignature(items);if(sig!==localSeen){localSeen=sig;refresh();}}),subscribeSceneReady(reset),subscribeSceneMetadata(refresh),subscribeSceneItems(items=>{
   if(gm){refresh();return;}
   if(!playerIdentity){rev++;setSnapshot(null);refresh();return;}
   const next=JSON.stringify(playerVisionCards(items,playerIdentity,system));
   if(next!==cardSignature){cardSignature=next;rev++;setSnapshot(null);refresh();}
  }),OBR.scene.grid.onChange(refresh),OBR.scene.fog.onChange(refresh),subscribePlayerChange(player=>{if(player.role!==playerRole||player.id!==playerId){playerRole=player.role;playerId=player.id;reset();}})];
  refreshRef.current=refresh;refresh();
  return()=>{live=false;epoch.current++;rev++;if(timer!==undefined)clearTimeout(timer);offs.forEach(off=>off());refreshRef.current=()=>{};};
 },[obr.isAvailable,obr.isReady,gm,system]);
 useEffect(()=>{
  if(!gm||!obr.isAvailable||!obr.isReady){setPreviewToken("");setPreviewSurface(false);setPreviewState(null);return;}
  const sync=()=>{try{const p=parseVisionPreview(localStorage.getItem(VISION_PREVIEW_KEY));setPreviewToken(p?.room===OBR.room.id?p.token:"");setPreviewSurface(p?.room===OBR.room.id&&p.surface===true);setPreviewCells(p?.room===OBR.room.id?p.cells:undefined);setPreviewState(matchingGmPreviewStatus(localStorage.getItem(VISION_PREVIEW_STATUS),p?.room===OBR.room.id?p:null));}catch{setPreviewToken("");setPreviewSurface(false);}};
  const onStorage=(e:StorageEvent)=>{if(e.key===null||e.key===VISION_PREVIEW_KEY||e.key===VISION_PREVIEW_STATUS)sync();};
  window.addEventListener("storage",onStorage);const off=subscribeSceneReady(()=>{setPreviewToken("");setPreviewSurface(false);setPreviewState(null);});sync();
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
 const registered=tokens.filter(x=>x.configured),available=tokens.filter(x=>!x.configured);
 const filtered=filterVisionRoster(registered,rosterSearch,rosterFilter);
 const source=registered.find(x=>x.id===observer),destination=tokens.find(x=>x.id===target);
 const togglePreview=(id:string,surface=true,cells:number|null|undefined=previewCells)=>{if(!gm||!scene)return;autoPreview.current=true;try{if(id){const nonce=crypto.randomUUID();localStorage.setItem(VISION_PREVIEW_KEY,JSON.stringify({room:OBR.room.id,token:id,nonce,...(surface?{surface:true}:{}),...(cells==null?{}:{cells})}));setPreviewState({state:"requested",count:0});}else{localStorage.removeItem(VISION_PREVIEW_KEY);setPreviewState(null);}setPreviewToken(id);setPreviewSurface(!!id&&surface);setPreviewCells(id?cells??undefined:undefined);}catch{setStatus("error");}};

 const setup=snapshot?.gm?snapshot.nativeSetup:null;
 const sceneReady=visionSceneReady(setup);
 const rosterLabel=(profile:VisionProfile)=>!visionEnabled(profile)?"rosterOff":sceneReady?"rosterOn":"rosterPending";
 const nativeReason=(item:typeof tokens[number])=>!visionEnabled(item.profile)?"playerOff":!item.assignment?.playerId?"playerUnassigned":!item.visible?"playerMasked":item.hidden?"playerStatsRestricted":!setup?.walls||!setup.playerVision?"playerSceneOff":setup.filled!==true?"playerFogMissing":!item.profile.field?.limit?"playerRangeMissing":"playerReady";
 const sourceEffects=source?effectiveVisionProfile(source.profile,source.conditions,system):null;
 const advice=source?smokeVisionAdvice(source.profile,source.conditions,system):null;
 const targetEffects=destination?visualConditions(system,destination.conditions):null;
 useEffect(()=>{setSeeInvisible(false);setApplyConcealment(false);setIgnoreZoneDarkness(false);},[observer,target]);
 useEffect(()=>{const expires=scene?.contextExpiresAt;if(!expires)return;const tick=setTimeout(()=>refreshRef.current(),Math.max(1,expires-Date.now()+15));return()=>clearTimeout(tick);},[scene?.contextExpiresAt]);
 const selectObserver=(id:string)=>{if(busy)return;if(draft&&editing.current&&JSON.stringify(draft)!==JSON.stringify(editing.current.profile)&&!window.confirm(t("environment.editor.discard")))return;setObserver(id);setEditorTab("profile");const item=registered.find(x=>x.id===id);setDraft(item?{...item.profile}:null);editing.current=item?{id,profile:item.profile}:null;setStatus("");};
 const addTokens=async(fromMap:boolean)=>{
  if(!gm||busy||!scene)return;
  const generation=epoch.current,room=OBR.room.id,current=()=>roleRef.current&&generation===epoch.current&&room===OBR.room.id;
  setBusy(true);setStatus("");
  try{const ids=fromMap?await OBR.player.getSelection():[addId];const count=await registerVisionTokens(ids??[],system,current);if(current()){setStatus(count?"rosterAdded":"rosterNothing");setAddId("");if(current())refreshRef.current();}}
  catch{if(current())setStatus("error");}finally{setBusy(false);}
 };
 const changeRoster=async(item:typeof tokens[number],remove=false)=>{
  if(!gm||busy||!item.configured)return;
  if(remove&&!window.confirm(tr("rosterRemoveConfirm")))return;
  const generation=epoch.current,room=OBR.room.id,current=()=>roleRef.current&&generation===epoch.current&&room===OBR.room.id;
  setBusy(true);setStatus("");
  try{const next=remove?null:{...item.profile,enabled:!visionEnabled(item.profile)};const ok=await writeVisionProfile(item.id,system,item.profile,next,current,true);
   if(current()){setStatus(ok?remove?"rosterRemoved":"saved":"error");if(ok){if((remove||next&&!visionEnabled(next))&&previewToken===item.id)togglePreview("");if(observer===item.id){if(remove){setObserver("");setDraft(null);editing.current=null;}else{const value=parseVision(next,system)!;setDraft(value);editing.current={id:item.id,profile:value};}}if(current())refreshRef.current();}}}
  catch{if(current())setStatus("error");}finally{setBusy(false);}
 };
 const save=async(reset=false)=>{
  if(!gm||busy||!source||!draft||editing.current?.id!==source.id)return;
  const expected=editing.current.profile,valid=reset?parseVision({...newRegisteredVision(),enabled:expected.enabled},system):parseVision(draft,system);
  if(!reset&&!valid){setStatus("error");return;}
  const generation=epoch.current,room=OBR.room.id,current=()=>roleRef.current&&generation===epoch.current&&room===OBR.room.id;
  setBusy(true);setStatus("");
  try{const ok=await writeVisionProfile(source.id,system,expected,valid,current,true);if(current()){setStatus(ok?"saved":"error");if(ok){const value=valid??defaultVision();setDraft(value);editing.current={id:source.id,profile:value};refreshRef.current();}}}
  catch{if(current())setStatus("error");}finally{setBusy(false);}
 };
 const diagnosis=scene&&source&&visionEnabled(source.profile)&&destination&&source.id!==destination.id?diagnoseVision({system,profile:source.profile,observer:source.position,observerRotation:source.rotation,target:destination.position,magicalDarkness:magic,ignoreZoneDarkness,observerConditions:source.conditions,targetConditions:destination.conditions,seeInvisible,applyConcealment,...scene}):null;
 const overview=useMemo(()=>gm&&editorTab==="perception"&&showOverview&&scene&&source&&source.visible&&visionEnabled(source.profile)?diagnoseVisionOverview({system,profile:source.profile,observer:source.position,observerRotation:source.rotation,magicalDarkness:false,observerConditions:source.conditions,...scene},source.id,tokens):null,[gm,editorTab,showOverview,scene,source,system,tokens]);
 const light=(value:string|null)=>value===null?tr("unknown"):t("environment.light."+value);
 const feet=diagnosis&&Number.isFinite(diagnosis.distance)&&scene&&scene.grid.dpi>0?convertGridToFeet(diagnosis.distance/scene.grid.dpi,parseGridScale(scene.grid.rawScale)):undefined;
 const patch=(p:Partial<VisionProfile>)=>setDraft(old=>old?{...old,...p}:null);
 const patchField=(p:Partial<VisionField>)=>setDraft(old=>old?{...old,field:{angle:360,offset:0,...old.field,...p}}:null);
 const patchSense=(index:number,value:Partial<SpecialSense>)=>setDraft(old=>old?{...old,specialSenses:old.specialSenses?.map((s,i)=>i===index?{...s,...value}:s)}:null);
 const addSense=()=>setDraft(old=>{if(!old)return old;const senses=old.specialSenses??[];const kind=specialKinds(system).find(k=>!senses.some(s=>s.kind===k));return kind&&senses.length<MAX_SPECIAL_SENSES?{...old,specialSenses:[...senses,defaultSpecialSense(kind)]}:old;});
 const patchTemporary=(p:Partial<TemporaryVision>)=>setDraft(old=>old?.temporary?{...old,temporary:{...old.temporary,...p}}:old);
 const conditionLabels=(ids:string[])=>ids.length?ids.map(id=>tr("conditions."+id)).join(", "):tr("noConditions");
 useEnvironmentDraft(gm&&(!!draft&&!!editing.current&&JSON.stringify(draft)!==JSON.stringify(editing.current.profile)),busy);
 return <section className="core-ws-surface core-ws-section">
  <h2><Eye size={16} aria-hidden="true"/>{tr("title")}</h2>
  {!gm&&<EnvironmentDetectionTransport key={String(gm)+"/"+system} obr={obr} gm={gm} system={system} characters={playerTokens.filter(x=>visionEnabled(x.profile))}/>}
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
    <dt>{tr("knownState")}</dt><dd>{tr(!visionEnabled(token.profile)?"rosterOff":known.effective.blinded?"knownBlind":known.state.dazzled?"knownDazzled":"knownNoPenalty")}</dd>
    {token.profile.specialSenses?.length? <><dt>{t("vision.special.title")}</dt><dd>{token.profile.specialSenses.map(s=>(s.name??t("vision.special.kind."+s.kind))+" · "+s.range+" "+t("environment.lights."+s.unit)).join(", ")}</dd></>:null}
    <dt>{tr("statEffects")}</dt><dd>{conditionLabels(known.state.ids)}</dd>
    <dt>{tr("nativeSignal")}</dt><dd>{tr("native."+token.nativeSignal)}</dd>
   </dl></div>;
  })}<p className="core-ws-muted">{tr("playerFocusHelp")}</p></>}<p className="core-ws-muted">{tr("playerNativeHelp")}</p></>:<>
   {!scene?<p>{t("environment.render.noScene")}</p>:<>
    {!source&&<div className="env-vision-roster">
     <div className="env-item"><strong>{tr("rosterTitle")} ({registered.length})</strong><small>{tr("rosterCount")} : {registered.filter(x=>visionEnabled(x.profile)).length}/{registered.length}</small>
      <label>{tr("rosterAdd")} <select disabled={busy} value={available.some(x=>x.id===addId)?addId:""} onChange={e=>setAddId(e.target.value)}><option value="">{tr("choose")}</option>{available.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <div className="env-roster-actions"><button type="button" className="env-primary" disabled={busy||!available.some(x=>x.id===addId)} onClick={()=>void addTokens(false)}><Plus size={15}/>{tr("rosterAdd")}</button><button type="button" disabled={busy} onClick={()=>void addTokens(true)}><MousePointer2 size={15}/>{tr("rosterAddSelection")}</button></div>
      {!registered.length&&<p>{tr("rosterEmpty")}</p>}
     </div>
     {registered.length>0&&<div className="env-vision-filter"><input aria-label={tr("rosterSearch")} placeholder={tr("rosterSearch")} value={rosterSearch} onChange={e=>setRosterSearch(e.target.value)}/><select aria-label={tr("rosterFilter")} value={rosterFilter} onChange={e=>setRosterFilter(e.target.value as VisionRosterFilter)}>{(["all","enabled","disabled"] as const).map(x=><option key={x} value={x}>{tr("rosterFilter."+x)}</option>)}</select></div>}
     {registered.length>0&&!filtered.length&&<p>{tr("rosterNoMatch")}</p>}
     {filtered.map(item=><div key={item.id} className="env-item env-roster-row"><div className="env-roster-heading"><UserRound size={20}/><div><strong>{item.name}</strong><small>{t("environment.sense."+item.profile.sense)} · {item.assignment?.playerName??tr("rosterUnassigned")}{" · "+tr(visionRosterVisibility(item))}{item.hidden?" · "+tr("rosterStatsRestricted"):""}</small></div></div>
      <div className="env-roster-actions"><button type="button" aria-pressed={visionEnabled(item.profile)} disabled={busy} className={visionEnabled(item.profile)&&sceneReady?"env-primary":""} onClick={()=>void changeRoster(item)}>{visionEnabled(item.profile)?<Eye size={16}/>:<EyeOff size={16}/>} {tr(rosterLabel(item.profile))}</button><button type="button" disabled={busy} onClick={()=>selectObserver(item.id)}><Settings size={15}/>{tr("rosterSettings")}</button><button type="button" disabled={busy} title={tr("rosterRemove")} aria-label={tr("rosterRemove")+" "+item.name} onClick={()=>void changeRoster(item,true)}><Trash2 size={15}/></button></div>
     </div>)}
     <EnvironmentDisclosure label={tr("rosterInformation")}><small>{tr("rosterHelp")}</small>{registered.map(item=><p key={item.id}><strong>{item.name}</strong> · {tr(nativeReason(item))}</p>)}</EnvironmentDisclosure>
    </div>}
    {previewToken&&<div className="env-item"><p role="status">{tr("rosterPreview")} : {tokens.find(x=>x.id===previewToken)?.name??tr("unknown")}</p><p role="status">{tr("previewState."+(previewState?.state??"requested"))}{previewState?.state==="rendered"?" · "+previewState.count:""}</p><small>{tr("rosterPreviewHelp")}</small><label><input type="checkbox" checked={previewSurface} onChange={e=>togglePreview(previewToken,e.target.checked)}/> {tr("previewSurface")}</label><label>{t("environment.comparison.previewRadius")} <select value={previewCells??""} onChange={e=>{const cells=e.target.value?Number(e.target.value):null;togglePreview(previewToken,previewSurface,cells);}}><option value="">{t("environment.comparison.autoRadius")}</option>{[3,6,9,PREVIEW_DEFAULT_CELLS,18,24,PREVIEW_MAX_CELLS].map(n=><option key={n} value={n}>{n} {t("environment.lights.grid")}</option>)}</select></label><small>{t("environment.comparison.previewRadiusHelp")}</small><button type="button" onClick={()=>togglePreview("")}>{tr("previewStop")}</button></div>}
    {source&&draft&&<>
     <button type="button" disabled={busy} onClick={()=>selectObserver("")}><ArrowLeft size={15}/>{tr("rosterBack")}</button>
     <div className="env-character-card"><UserRound size={25} aria-hidden="true"/><div><strong>{source.name}</strong><small>{sourceEffects?t("environment.sense."+sourceEffects.effective.sense):t("environment.sense."+source.profile.sense)}</small></div></div>
     <small>{tr(rosterLabel(source.profile))} · {tr(nativeReason(source))}</small>
     <EditorTabs items={VISION_EDITOR_TABS} value={editorTab} onChange={setEditorTab}/>
     <EditorGroup show={editorTab==="profile"}>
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
     <div className="env-item"><strong>{tr("fieldTitle")}</strong>
      <div className="env-diagram-card"><AngleDiagram angle={draft.field?.angle??360} offset={draft.field?.offset??0} ratio={draft.field?.limit&&draft.field.limit.value>0?visionBrightDistance(draft.field.limit)/draft.field.limit.value:.86}/><div><strong>{Number.isFinite(draft.field?.angle??360)?draft.field?.angle??360:"—"}°</strong><small>{t("environment.editor.diagram")}</small><small>{tr("fieldHelp")}</small></div></div>
      <strong>{tr("fieldAngle")}</strong><div className="env-preset-grid env-vision-angle-presets">{VISION_ANGLE_PRESETS.map(angle=><button type="button" key={angle} disabled={busy} aria-pressed={(draft.field?.angle??360)===angle} className={(draft.field?.angle??360)===angle?"env-primary":""} onClick={()=>patchField({angle})}><AngleDiagram angle={angle} ratio={.7}/>{angle}°</button>)}</div>
      <EnvironmentDisclosure label={tr("fieldCustomAngle")}><label>{tr("fieldCustomAngle")} <input disabled={busy} type="number" min={5} max={360} step={.5} value={draft.field?Number.isFinite(draft.field.angle)?draft.field.angle:"":360} onChange={e=>patchField({angle:e.target.valueAsNumber})}/></label>
      {(draft.field?.angle??360)<360&&<label>{tr("fieldOffset")} <input disabled={busy} type="number" min={0} max={360} step={1} value={Number.isFinite(draft.field?.offset)?draft.field?.offset:""} onChange={e=>patchField({offset:e.target.valueAsNumber})}/></label>}</EnvironmentDisclosure>
      <strong>{tr("fieldDistancePresets")}</strong><div className="env-preset-grid env-vision-distance-presets">{VISION_DISTANCE_PRESETS.map(p=><button type="button" key={p.id} disabled={busy} aria-pressed={draft.field?.limit?.unit==="grid"&&draft.field.limit.value===p.total&&draft.field.limit.bright===p.bright} onClick={()=>patchField({limit:visionDistancePreset(p.id)!})}><strong>{tr("fieldPreset."+p.id)}</strong><small>{p.bright}/{p.total} {t("environment.lights.grid")}</small></button>)}</div>
      <label><input disabled={busy} type="checkbox" checked={!!draft.field?.limit} onChange={e=>patchField({limit:e.target.checked?visionDistancePreset("standard")!:undefined})}/> {tr("fieldLimit")}</label>
      {draft.field?.limit&&<>
       <label>{tr("fieldDistance")} <input disabled={busy} type="number" min={0} max={5000} step={.5} value={Number.isFinite(draft.field.limit.value)?draft.field.limit.value:""} onChange={e=>{const value=e.target.valueAsNumber,l=draft.field!.limit!;patchField({limit:{...l,value,...(l.bright!==undefined?{bright:Math.min(l.bright,value)}:{})}});}}/></label>
       <label>{tr("fieldBrightDistance")} <input disabled={busy} type="number" min={0} max={draft.field.limit.value} step={.1} value={Number.isFinite(visionBrightDistance(draft.field.limit))?visionBrightDistance(draft.field.limit):""} onChange={e=>patchField({limit:{...draft.field!.limit!,bright:e.target.valueAsNumber}})}/></label><small>{tr("fieldFadeDistance")} : {Number.isFinite(draft.field.limit.value)?Math.max(0,Math.round((draft.field.limit.value-visionBrightDistance(draft.field.limit))*100)/100):"—"} {t("environment.lights."+draft.field.limit.unit)}</small><small>{tr("fieldFadeHelp")}</small>
       <label>{tr("rangeUnit")} <select disabled={busy} value={draft.field.limit.unit} onChange={e=>patchField({limit:{...draft.field!.limit!,unit:e.target.value as VisionProfile["unit"]}})}>{(["feet","meters","grid"] as const).map(x=><option key={x} value={x}>{t("environment.lights."+x)}</option>)}</select></label>
      </>}
      <button type="button" disabled={busy||!draft.field} onClick={()=>patch({field:undefined})}>{tr("fieldReset")}</button>
     </div>
     <EnvironmentDisclosure label={t("vision.ui.sharing")}> <label>{t("vision.ui.group")} <select disabled={busy} value={draft.shareGroup??0} onChange={e=>patch({shareGroup:Number(e.target.value)||undefined})}><option value={0}>{t("vision.ui.noGroup")}</option>{Array.from({length:8},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}</select></label><small>{t("vision.ui.groupHelp")}</small></EnvironmentDisclosure>
     <EnvironmentDisclosure label={t("vision.special.title")}><p>{t("vision.special.help")}</p>
      {(draft.specialSenses??[]).map((s,i)=><div className="env-item" key={i}>
       <label>{t("vision.special.kindLabel")} <select disabled={busy} value={s.kind} onChange={e=>{const kind=e.target.value as SpecialSenseKind;patchSense(i,{...defaultSpecialSense(kind),name:kind==="custom"?s.name??"":undefined,conditionInstanceId:s.conditionInstanceId});}}>{specialKinds(system).filter(k=>k===s.kind||!(draft.specialSenses??[]).some(x=>x.kind===k)).map(k=><option key={k} value={k}>{t("vision.special.kind."+k)}</option>)}</select></label>
       {s.kind==="custom"&&<label>{t("vision.special.name")} <input disabled={busy} value={s.name??""} maxLength={60} onChange={e=>patchSense(i,{name:e.target.value})}/></label>}
       <label>{t("vision.special.precision")} <select disabled={busy} value={s.precision} onChange={e=>patchSense(i,{precision:e.target.value as SpecialSense["precision"]})}>{SENSE_PRECISIONS.map(k=><option key={k} value={k}>{t("vision.special.precision."+k)}</option>)}</select></label>
       <label>{t("environment.range")} <input disabled={busy} type="number" min={.01} max={5000} step={.5} value={Number.isFinite(s.range)?s.range:""} onChange={e=>patchSense(i,{range:e.target.valueAsNumber})}/></label>
       <label>{tr("rangeUnit")} <select disabled={busy} value={s.unit} onChange={e=>patchSense(i,{unit:e.target.value as SpecialSense["unit"]})}>{(["feet","meters","grid"] as const).map(k=><option key={k} value={k}>{t("environment.lights."+k)}</option>)}</select></label>
       <label>{tr("temporaryLink")} <select disabled={busy} value={s.conditionInstanceId??""} onChange={e=>patchSense(i,{conditionInstanceId:e.target.value||undefined})}><option value="">{t("vision.special.permanent")}</option>{s.conditionInstanceId&&!source.conditions.some(c=>c.id===s.conditionInstanceId)&&<option value={s.conditionInstanceId}>{tr("temporaryInactive")}</option>}{source.conditions.map(c=><option key={c.id} value={c.id}>{t("stats.conditions.catalog."+c.conditionId)}</option>)}</select></label>
       <button type="button" disabled={busy} onClick={()=>patch({specialSenses:(draft.specialSenses??[]).filter((_,j)=>i!==j)})}>{t("vision.special.remove")}</button>
      </div>)}
      <button type="button" disabled={busy||(draft.specialSenses?.length??0)>=MAX_SPECIAL_SENSES||specialKinds(system).every(k=>draft.specialSenses?.some(s=>s.kind===k))} onClick={addSense}>{t("vision.special.add")}</button>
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
    <EnvironmentDisclosure label={t("environment.conditionSync.title")}><EnvironmentConditionMonitor tokens={registered} system={system} onSelect={id=>selectObserver(id)}/></EnvironmentDisclosure>
    <EnvironmentDisclosure label={t("environment.nativeEngine.title")}><p>{t("environment.nativeEngine.help")}</p>{!nativePlans.length?<small>{t("environment.nativeEngine.noObservers")}</small>:nativePlans.map(({token,plan})=><p key={token.id}><strong>{token.name}</strong> · {plan.ok?`${Math.round(plan.source.radius/scene.grid.dpi*100)/100} ${t("environment.lights.grid")} · ${plan.source.angle}° · ${t("environment.architecture.observerElevation")} ${plan.source.zIndex} · ${t("environment.nativeEngine."+plan.source.render)}`:t("environment.nativeEngine."+plan.reason)}</p>)}</EnvironmentDisclosure>
    <EnvironmentDisclosure label={t("environment.smokeReview.open")}>
     <EnvironmentSmokeReview tokens={registered} system={system} grid={scene.grid} fog={compatibility?.fog??null} protectedMode={compatibility?.protected??true} selected={source?.id??""} onSelect={id=>{selectObserver(id);}}/>
    </EnvironmentDisclosure>

     {editorTab==="integration"&&<EnvironmentNativeVisionPilot token={source.id} visible={source.visible&&visionEnabled(source.profile)}/>}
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
     {editorTab==="perception"&&!visionEnabled(source.profile)&&<p>{tr("rosterDisabledHelp")}</p>}
     <EditorGroup show={editorTab==="perception"&&visionEnabled(source.profile)}>
     <p>{t("environment.editor.savedPerception")}</p>
     <button type="button" disabled={busy||!visionEnabled(source.profile)} onClick={()=>togglePreview(previewToken===source.id?"":source.id)}><Eye size={14}/>{tr(previewToken===source.id?"previewStop":"previewStart")}</button>
     <EnvironmentDisclosure label={tr("previewLegend")}><p>{tr("previewHelp")}</p><p>{tr("previewColors")}</p><p>{tr("previewSurfaceHelp")}</p><p>{tr("previewSurfaceColors")}</p></EnvironmentDisclosure>
     <h3 className="env-subheading">{tr("overviewTitle")}</h3>
     <label><input type="checkbox" checked={showOverview} onChange={e=>setShowOverview(e.target.checked)}/> {tr("overviewToggle")}</label>
     {showOverview&&<p className="core-ws-muted">{tr("overviewHelp")}</p>}
     {showOverview&&!source.visible&&<p>{tr("overviewHidden")}</p>}
     {overview&&<div className="env-item"><p>{tr("overviewCount")} : {overview.rows.length}/{overview.total}</p>
      {overview.rows.map(row=><p key={row.id}><strong>{tokens.find(x=>x.id===row.id)?.name}</strong> · {light(row.diagnosis.effective)}{row.diagnosis.field!=="open"?" · "+tr("field."+row.diagnosis.field):""}{row.diagnosis.darkness!=="none"?" · "+tr("darkness."+row.diagnosis.darkness):""} · {row.diagnosis.result?t("environment.result."+row.diagnosis.result.visibility)+" · "+t("environment."+row.diagnosis.result.render):tr("unknown")}</p>)}
     </div>}
     <EnvironmentDetectionPreview key={source.id+"/"+(source.assignment?.playerId??"")} recipient={source.assignment} gridDpi={scene.grid.dpi} observerId={source.id} targets={tokens} records={detection} ready={ledger.ready} busy={ledger.busy} error={ledger.error} onClear={()=>void ledger.clearScene()}/>
     <h3 className="env-subheading">{t("environment.ui.diagnosis")}</h3>
     <label>{tr("target")} <select value={destination?.id===source.id?"":destination?.id??""} onChange={e=>setTarget(e.target.value)}><option value="">{tr("choose")}</option>{tokens.filter(x=>x.id!==source.id).map(x=><option key={x.id} value={x.id}>{x.name}{x.visible?"":" (MJ)"}</option>)}</select></label>
     {editorTab==="perception"&&destination?.visible&&destination.id!==source.id&&<EnvironmentVisionComparison key={destination.id} system={system} scene={scene} target={destination} observers={registered.filter(x=>visionEnabled(x.profile))} detection={detection}/>}
     {targetEffects&&<p>{tr("conditionsTarget")} : {conditionLabels(targetEffects.ids)}</p>}
     {targetEffects?.invisible&&<label><input type="checkbox" checked={seeInvisible} onChange={e=>setSeeInvisible(e.target.checked)}/> {tr("seeInvisible")}</label>}
     {system==="PF2E"&&targetEffects?.concealed&&<label><input type="checkbox" checked={applyConcealment} onChange={e=>setApplyConcealment(e.target.checked)}/> {tr("relative")}</label>}
     {!!targetEffects?.relative.length&&<p>{tr("relativeNote")}</p>}
     <label><input type="checkbox" checked={ignoreZoneDarkness} disabled={magic} onChange={e=>setIgnoreZoneDarkness(e.target.checked)}/> {tr("darknessException")}</label>
     <small>{tr("darknessExceptionHelp")}</small>
     <label><input type="checkbox" checked={magic} onChange={e=>setMagic(e.target.checked)}/> {tr("magic")}</label>
     </EditorGroup>
    </>}
    {gm&&editorTab==="perception"&&diagnosis&&source&&destination&&<EnvironmentDetectionPanel system={system} diagnosis={diagnosis} observerName={source.name} targetName={destination.name} targetVisible={destination.visible} targetHidden={destination.hidden} targetConditions={destination.conditions} confirmed={readDetection(detection,source.id,destination.id)} disabled={!ledger.ready||ledger.busy} onChange={state=>{if(roleRef.current)void ledger.save(source.id,destination.id,state);}}/>}
    {editorTab==="perception"&&diagnosis&&<div role="status" className="env-item"><div className="env-result-summary"><Eye size={21}/><strong>{diagnosis.result?t("environment.result."+diagnosis.result.visibility):tr("unknown")}</strong></div><dl>
     <dt>{tr("distance")}</dt><dd>{!Number.isFinite(diagnosis.distance)?tr("unknown"):feet===undefined?Math.round(diagnosis.distance)+" px":Math.round(feet*100)/100+" ft"}</dd>
     <dt>{tr("ambient")}</dt><dd>{light(diagnosis.ambient)}</dd>
     <dt>{tr("artificial")}</dt><dd>{light(diagnosis.artificial)}{diagnosis.skipped>0?" · "+tr("skipped")+": "+diagnosis.skipped:""}</dd>
     <dt>{tr("combined")}</dt><dd>{light(diagnosis.effective)}</dd>
     <dt>{tr("darknessTitle")}</dt><dd>{tr("darkness."+diagnosis.darkness)}</dd>
     <dt>{tr("fieldTitle")}</dt><dd>{tr("field."+diagnosis.field)}</dd>
     <dt>{tr("line")}</dt><dd>{tr(diagnosis.blocked===null?"unknown":diagnosis.blocked?"blocked":"open")}</dd>
     <dt>{t("environment.result")}</dt><dd><strong>{diagnosis.result?t("environment.result."+diagnosis.result.visibility)+" · "+t("environment."+diagnosis.result.render):tr("unknown")}</strong></dd>
    </dl>{diagnosis.specialSenses?.length?<div className="env-item"><strong>{t("vision.special.title")}</strong>{diagnosis.specialSenses.map((s,i)=><p key={i}>{s.name??t("vision.special.kind."+s.kind)} · {t("vision.special.precision."+s.precision)} · {t("vision.special.status."+s.status)}</p>)}<small>{t("vision.special.diagnostic")}</small></div>:null}{diagnosis.weather?.length? <p>{t("vision.ui.weatherAdvisory")} : {diagnosis.weather.map(k=>t("environment.render.kind."+k)).join(", ")}. {t("vision.ui.weatherAdvisoryHelp")}</p>:null}{diagnosis.sightLimited&&<p>{t("vision.ui.sightLimitReached")}</p>}{diagnosis.sceneConcealment&&<p>{t("vision.ui.sceneConcealmentActive")}</p>}{diagnosis.darkness!=="none"&&<p>{tr(diagnosis.darkness==="path"?"darknessPathNote":diagnosis.darkness==="exception"?"darknessExceptionNote":"darknessNote")}</p>}{diagnosis.ambient===null&&diagnosis.darkness!=="zone"&&diagnosis.darkness!=="manual"&&<p>{tr("ambientUnknown")}</p>}{diagnosis.rangeUnknown&&<p>{tr("rangeUnknown")}</p>}
    {diagnosis.result?.visibility==="concealed"&&system==="PF2E"&&<p>{tr("concealCheck")}</p>}
    {targetEffects?.invisible&&!seeInvisible&&<p>{tr("invisibleNote")}</p>}
    {diagnosis.result?.visibility==="obscured"&&system==="DND5E"&&<p>{tr("disadvantage")}</p>}
    </div>}
   </>}
  </>}
  {gm&&<EnvironmentDetectionTransport key={String(gm)+"/"+system} obr={obr} gm={gm} system={system} characters={[]}/>}
  {status&&<p role="status">{tr(status)}</p>}<p className="core-ws-muted">{tr("note")} {tr("public")}</p>
 </section>;
}
