import {EnvironmentSmokeMigration} from "./EnvironmentSmokeMigration";
import {Settings,Eye,EyeOff} from "lucide-react";
import {visionSceneAction} from "./visionInterfaceModel";
import {SIGHT_LIMITS,validSightLimit} from "./perceptionWeatherModel";
import {nativeSceneAmbient} from "./nativeAmbientModel";
import type {LightLevel} from "./environmentModel";
import {VISION_AMBIENT_KEY,parseAmbient,type RulesAmbient} from "./visionProfileModel";
import {writeRulesAmbient} from "./visionProfileService";
import {readFogFilled} from "./fogCompatibilityService";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneReady,subscribeSceneMetadata,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {ARCHITECTURE_KEY,parseArchitecture,type ArchitectureScene} from "./architectureModel";
import {writeArchitecture,setNativeArchitecture,activateNativeVisionScene} from "./architectureService";
import {NATIVE_PLAYER_STATUS} from "./nativePlayerOwnership";
import type {NativePlayerState} from "./nativePlayerVisionModel";
import {useEnvironmentDraft} from "./EnvironmentDraftGuard";
export function NativePlayerVisionPanel({obr,gm,compact=false,onOpenScene}:{obr:ObrReadyState;gm:boolean;compact?:boolean;onOpenScene?:()=>void}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.playerEngine."+key);
 const [scene,setScene]=useState<ArchitectureScene|null>(null),[status,setStatus]=useState<{state:NativePlayerState;count:number;brightPatches?:number;dimPatches?:number;block?:string;observerBudget?:number;atBudget?:boolean;zonePatches?:number;litPatches?:number;zoneBudget?:number;litBudget?:number;sourceSummary?:{observers:number;eligibleInDim:number;emitters:number}}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const [ambient,setAmbient]=useState<RulesAmbient>("auto"),[resolved,setResolved]=useState<LightLevel|null>(null),[filled,setFilled]=useState<boolean|null>(null),[message,setMessage]=useState("");
 const epoch=useRef(0),lock=useRef(false);
 useEnvironmentDraft(false,busy);
 useEffect(()=>{
  if(!obr.isAvailable||!obr.isReady)return;
  let live=true,rev=0,identity="";
  const sync=()=>{try{const x=JSON.parse(localStorage.getItem(NATIVE_PLAYER_STATUS)??"null");setStatus(x?.room===OBR.room.id?x:null);}catch{setStatus(null);}};
  const refresh=async()=>{const ticket=++rev,room=OBR.room.id;try{const [meta,fog]=await Promise.all([OBR.scene.getMetadata(),readFogFilled()]);if(live&&rev===ticket&&room===OBR.room.id){setScene(gm?parseArchitecture(meta[ARCHITECTURE_KEY]):null);setAmbient(parseAmbient(meta[VISION_AMBIENT_KEY]));setResolved(nativeSceneAmbient(meta));setFilled(fog);}}catch{if(live&&rev===ticket)setScene(null);}};
  const reset=()=>{epoch.current++;setFilled(null);setResolved(null);setScene(null);setStatus(null);void refresh();};
  const offs=[subscribeSceneReady(reset),subscribeSceneMetadata(()=>void refresh()),OBR.scene.fog.onChange(()=>void refresh()),subscribePlayerChange(p=>{const next=p.id+"/"+p.role;if(identity!==next){identity=next;reset();}})];
  const storage=(e:StorageEvent)=>{if(e.key===NATIVE_PLAYER_STATUS||e.key===null)sync();};window.addEventListener("storage",storage);sync();void refresh();
  return()=>{live=false;epoch.current++;offs.forEach(fn=>fn());window.removeEventListener("storage",storage);};
 },[obr.isAvailable,obr.isReady,gm]);
 const run=async(fn:(current:()=>boolean)=>Promise<void>)=>{if(!gm||lock.current||!scene)return;lock.current=true;setBusy(true);setError(false);setMessage("");const ticket=epoch.current,room=OBR.room.id,current=()=>ticket===epoch.current&&room===OBR.room.id;try{await fn(current);}catch{if(current())setError(true);}finally{lock.current=false;setBusy(false);}};
 const startScene=()=>void run(async current=>{if(!window.confirm(t("vision.ui.quickStartConfirm")))return;const r=await activateNativeVisionScene(current);if(!current())return;if(r.status==="requested"&&r.state){setScene(r.state);setFilled(await readFogFilled());setMessage(t("vision.ui.quickStarted"));}else{setMessage(t("vision.ui.quickBlock."+r.status));}});
 const pauseAuto=()=>void run(async current=>{const saved=await writeArchitecture(current,old=>{const {playerVision:_,...rest}=old;return {...rest,autoVision:false};});if(current()){if(saved)setScene(saved);else setError(true);}});
 const walls=()=>void run(async current=>{const next=!scene?.native;if(next&&!window.confirm(t("environment.architecture.nativeConfirm")))return;const r=await setNativeArchitecture(next,current);if(current()){if(r){setScene(r.state);setMessage(t("environment.architecture.native."+r.status));}else setError(true);}});
 const changeAmbient=(value:RulesAmbient)=>void run(async current=>{const ok=await writeRulesAmbient(value,current);if(current()){if(ok){setAmbient(value);setResolved(value==="auto"?null:value);const meta=await OBR.scene.getMetadata();if(current())setResolved(nativeSceneAmbient(meta));}else setError(true);}});
 const changeSolarFog=()=>void run(async current=>{const next=scene?.solarFogRules!==true;const saved=await writeArchitecture(current,old=>{const {solarFogRules:_,...rest}=old;return next?{...rest,solarFogRules:true}:rest;});if(current()){if(saved)setScene(saved);else setError(true);}});
 const changeMagic=()=>void run(async current=>{const next=!scene?.magicalDarkness;const saved=await writeArchitecture(current,old=>{const {magicalDarkness:_,...rest}=old;return next?{...rest,magicalDarkness:true}:rest;});if(current()){if(saved)setScene(saved);else setError(true);}});
 const changeSight=(value:number)=>void run(async current=>{if(value!==0&&!validSightLimit(value))return;const saved=await writeArchitecture(current,old=>{const {sightLimit:_,...rest}=old;return validSightLimit(value)?{...rest,sightLimit:value}:rest;});if(current()){if(saved)setScene(saved);else setError(true);}});
 const changeConcealment=()=>void run(async current=>{const next=!scene?.sceneConcealment;const saved=await writeArchitecture(current,old=>{const {sceneConcealment:_,...rest}=old;return next?{...rest,sceneConcealment:true}:rest;});if(current()){if(saved)setScene(saved);else setError(true);}});
 const changeSharing=(mode:string)=>void run(async current=>{if(mode!=="individual"&&mode!=="party"&&mode!=="group")return;if(mode!=="individual"&&!window.confirm(t("vision.ui.shareConfirm")))return;const saved=await writeArchitecture(current,old=>{const {sharing:_,...rest}=old;return mode==="individual"?rest:{...rest,sharing:mode};});if(current()){if(saved)setScene(saved);else setError(true);}});
 const budgetStatus=status?.observerBudget?<small>{t("vision.ui.observerBudget")} : {status.observerBudget}{status.atBudget?" · "+t("vision.ui.observerBudgetReached"):""}</small>:null;
 const patchStatus=status?.state==="active"&&((status.zonePatches??0)+(status.litPatches??0)>0)?<small>{t("vision.ui.zonePatchBudget")} : {status.zonePatches}/{status.zoneBudget} · {t("vision.ui.litPatchBudget")} : {status.litPatches}/{status.litBudget}</small>:null;
 const action=visionSceneAction(scene,filled,status?.state);
 const stateLabel=status?tr("state."+status.state):t("environment.loading");
 const ambientLabel=resolved===null?t("vision.ui.awaitSolar"):t("environment.light."+resolved);
 const realStatus=<p role="status" className="env-vision-state"><span className={"env-vision-indicator "+(status?.state==="active"?"is-active":"")}/><strong>{stateLabel}</strong>{status?.state==="active"&&<small> · {status.count} {t("vision.ui.realSources")}</small>}</p>;
 const sourceHint=gm&&status?.state==="noSources"&&status.sourceSummary?<div className="env-item"><small>{t("vision.ui.configuredObservers")} : {status.sourceSummary.observers} · {t("vision.ui.eligibleObservers")} : {status.sourceSummary.eligibleInDim} · {t("vision.ui.compatibleEmitters")} : {status.sourceSummary.emitters}</small><small>{t(status.sourceSummary.eligibleInDim===0?"vision.ui.noEligibleObserver":status.sourceSummary.emitters===0?"vision.ui.noCompatibleEmitter":"vision.ui.noLitIntersection")}</small></div>:null;
 const alerts=<>{sourceHint}{gm&&scene?.playerVision&&filled===false&&<small role="status">{t("vision.ui.fogMissing")}</small>}{status?.block&&<p role="status">{t("vision.ui.quickBlock."+status.block)}</p>}{status?.atBudget&&<small role="status">{t("vision.ui.observerBudgetReached")}</small>}{message&&<p role="status">{message}</p>}{gm&&(status?.block==="smoke"||message===t("vision.ui.quickBlock.smoke"))&&<EnvironmentSmokeMigration recoveryOnly/>}{error&&<p role="alert">{tr("state.error")}</p>}</>;
 const ambientControl=<label>{t("vision.ui.ambient")} <select disabled={busy||!scene} value={ambient} onChange={e=>changeAmbient(e.target.value as RulesAmbient)}>{(["auto","bright","dim","dark"] as const).map(x=><option key={x} value={x}>{x==="auto"?t("vision.ui.followSolar"):t("environment.light."+x)}</option>)}</select></label>;
 const solarFogMode=ambient==="auto"?<small>{t(scene?.solarFogRules===true?"vision.ui.solarFogStrictMode":"vision.ui.solarFogStableMode")}</small>:null;
 const mainAction=action==="resume"||action==="repair"?<button type="button" className="env-primary" disabled={busy||!scene} onClick={startScene}><Eye size={15}/>{t(action==="resume"?"vision.ui.resumeVision":"vision.ui.quickStart")}</button>:null;
 if(gm&&compact)return <div className="env-item env-vision-quick"><div className="env-vision-quick-heading">{realStatus}<button type="button" onClick={onOpenScene} disabled={!onOpenScene}><Settings size={15}/>{t("vision.ui.sceneShort")}</button></div>{ambientControl}{solarFogMode}{resolved===null&&<small>{t("vision.ui.quickChooseLight")}</small>}{mainAction}{alerts}</div>;
 return <section className="core-ws-surface core-ws-section"><h2>{gm?t("vision.ui.sceneSettingsTitle"):tr("title")}</h2>
 {gm?<><div className="env-item"><strong>{t("vision.ui.quickTitle")}</strong>{realStatus}<small>{t(scene?.autoVision===false?"vision.ui.autoPaused":"vision.ui.autoEnabled")}</small>{mainAction}{scene&&scene.autoVision!==false&&<button type="button" disabled={busy} onClick={pauseAuto}><EyeOff size={15}/>{t("vision.ui.autoPause")}</button>}{alerts}</div>
 <div className="env-item"><strong>{t("vision.ui.ambient")}</strong>{ambientControl}<small>{t("vision.ui.ambientHelp")}</small>{ambient==="auto"&&<><label><input type="checkbox" disabled={busy||!scene} checked={scene?.solarFogRules===true} onChange={changeSolarFog}/>{t("vision.ui.solarFogStrict")}</label><small>{t("vision.ui.solarFogHelp")}</small>{solarFogMode}</>}<p role="status">{t("vision.ui.resolvedAmbient")} : {ambientLabel}</p><small>{t("vision.ui.realLightingAlways")}</small>{(resolved==="dark"||scene?.magicalDarkness)&&<><label><input type="checkbox" disabled={busy||!scene} checked={scene?.magicalDarkness===true} onChange={changeMagic}/>{t("vision.ui.magicalDarkness")}</label><small>{t("vision.ui.magicalDarknessHelp")}</small></>}</div>
 <div className="env-item"><strong>{t("vision.ui.sharing")}</strong><select disabled={busy||!scene} value={scene?.sharing??"individual"} onChange={e=>changeSharing(e.target.value)}>{["individual","party","group"].map(x=><option key={x} value={x}>{t("vision.ui.mode."+x)}</option>)}</select><small>{t("vision.ui.shareHelp")}</small></div>
 <EnvironmentDisclosure label={t("vision.ui.perceptionWeather")}><label>{t("vision.ui.sightLimit")} <select disabled={busy||!scene} value={scene?.sightLimit??0} onChange={e=>changeSight(Number(e.target.value))}><option value={0}>{t("vision.ui.noSightLimit")}</option>{SIGHT_LIMITS.map(n=><option key={n} value={n}>{n} {t("environment.lights.grid")}</option>)}</select></label><small>{t("vision.ui.sightLimitHelp")}</small><label><input type="checkbox" disabled={busy||!scene} checked={scene?.sceneConcealment===true} onChange={changeConcealment}/>{t("vision.ui.sceneConcealment")}</label><small>{t("vision.ui.sceneConcealmentHelp")}</small></EnvironmentDisclosure>
 <EnvironmentDisclosure label={t("vision.ui.technicalSettings")}><div className="env-item"><strong>{t("vision.ui.walls")}</strong><p>{t("environment.architecture."+(scene?.native?"nativeEnabled":"nativeDisabled"))}</p><button type="button" disabled={busy||!scene} onClick={walls}>{t("environment.architecture."+(scene?.native?"nativeStop":"nativeStart"))}</button><strong>{t("vision.ui.fog")}</strong><p>{t("vision.ui."+(filled===true?"fogReady":filled===false?"fogMissing":"fogUnknown"))}</p>{budgetStatus}{patchStatus}</div><p>{t("vision.ui.quickHelp")}</p><p>{tr("help")}</p><small>{tr("gmLocal")}</small></EnvironmentDisclosure>
 </>:<><p>{tr("playerHelp")}</p>{realStatus}{status?.atBudget&&<small>{t("vision.ui.observerBudgetReached")}</small>}<EnvironmentDisclosure label={t("vision.ui.technicalSettings")}>{budgetStatus}{patchStatus}{status?.state==="active"&&((status.brightPatches??0)+(status.dimPatches??0)>0)&&<small>{t("vision.ui.brightPatches")} : {status.brightPatches??0} · {t("vision.ui.dimPatches")} : {status.dimPatches??0}</small>}</EnvironmentDisclosure>{error&&<p role="alert">{tr("state.error")}</p>}</>}
 </section>;
}
