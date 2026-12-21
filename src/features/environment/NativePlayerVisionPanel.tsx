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
export function NativePlayerVisionPanel({obr,gm,compact=false}:{obr:ObrReadyState;gm:boolean;compact?:boolean}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.playerEngine."+key);
 const [scene,setScene]=useState<ArchitectureScene|null>(null),[status,setStatus]=useState<{state:NativePlayerState;count:number;brightPatches?:number;dimPatches?:number;block?:string}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false);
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
 const toggle=async()=>{if(!gm||!scene||lock.current)return;const next=!scene.playerVision;if(next&&(!scene.native||filled!==true||resolved===null||!window.confirm(tr("confirm"))))return;lock.current=true;setBusy(true);setError(false);const ticket=epoch.current,room=OBR.room.id,current=()=>ticket===epoch.current&&room===OBR.room.id;
  try{const saved=await writeArchitecture(current,old=>{if(next&&!old.native)return null;const {playerVision:_,autoVision:__,...rest}=old;return next?{...rest,playerVision:true}:{...rest,autoVision:false};});if(current()){if(saved)setScene(saved);else setError(true);}}catch{if(current())setError(true);}finally{lock.current=false;setBusy(false);}
 };
 const run=async(fn:(current:()=>boolean)=>Promise<void>)=>{if(!gm||lock.current||!scene)return;lock.current=true;setBusy(true);setError(false);setMessage("");const ticket=epoch.current,room=OBR.room.id,current=()=>ticket===epoch.current&&room===OBR.room.id;try{await fn(current);}catch{if(current())setError(true);}finally{lock.current=false;setBusy(false);}};
 const startScene=()=>void run(async current=>{if(!window.confirm(t("vision.ui.quickStartConfirm")))return;const r=await activateNativeVisionScene(current);if(!current())return;if(r.status==="requested"&&r.state){setScene(r.state);setFilled(await readFogFilled());setMessage(t("vision.ui.quickStarted"));}else{setMessage(t("vision.ui.quickBlock."+r.status));}});
 const pauseAuto=()=>void run(async current=>{const saved=await writeArchitecture(current,old=>{const {playerVision:_,...rest}=old;return {...rest,autoVision:false};});if(current()){if(saved)setScene(saved);else setError(true);}});
 const walls=()=>void run(async current=>{const next=!scene?.native;if(next&&!window.confirm(t("environment.architecture.nativeConfirm")))return;const r=await setNativeArchitecture(next,current);if(current()){if(r){setScene(r.state);setMessage(t("environment.architecture.native."+r.status));}else setError(true);}});
 const changeAmbient=(value:RulesAmbient)=>void run(async current=>{const ok=await writeRulesAmbient(value,current);if(current()){if(ok){setAmbient(value);setResolved(value==="auto"?null:value);const meta=await OBR.scene.getMetadata();if(current())setResolved(nativeSceneAmbient(meta));}else setError(true);}});
 const toggleLighting=()=>void run(async current=>{const next=!scene?.nativeLighting;if(next&&!window.confirm(t("vision.ui.nativeLightingConfirm")))return;const saved=await writeArchitecture(current,old=>{const {nativeLighting:_,...rest}=old;return next?{...rest,nativeLighting:true}:rest;});if(current()){if(saved)setScene(saved);else setError(true);}});
 const changeMagic=()=>void run(async current=>{const next=!scene?.magicalDarkness;const saved=await writeArchitecture(current,old=>{const {magicalDarkness:_,...rest}=old;return next?{...rest,magicalDarkness:true}:rest;});if(current()){if(saved)setScene(saved);else setError(true);}});
 const changeSight=(value:number)=>void run(async current=>{if(value!==0&&!validSightLimit(value))return;const saved=await writeArchitecture(current,old=>{const {sightLimit:_,...rest}=old;return validSightLimit(value)?{...rest,sightLimit:value}:rest;});if(current()){if(saved)setScene(saved);else setError(true);}});
 const changeConcealment=()=>void run(async current=>{const next=!scene?.sceneConcealment;const saved=await writeArchitecture(current,old=>{const {sceneConcealment:_,...rest}=old;return next?{...rest,sceneConcealment:true}:rest;});if(current()){if(saved)setScene(saved);else setError(true);}});
 const changeSharing=(mode:string)=>void run(async current=>{if(mode!=="individual"&&mode!=="party"&&mode!=="group")return;if(mode!=="individual"&&!window.confirm(t("vision.ui.shareConfirm")))return;const saved=await writeArchitecture(current,old=>{const {sharing:_,...rest}=old;return mode==="individual"?rest:{...rest,sharing:mode};});if(current()){if(saved)setScene(saved);else setError(true);}});
 const realStatus=<p role="status">{t("vision.ui.realStatus")} : {tr("state."+(status?.state??"off"))}{status?.state==="active"?" · "+status.count+" "+t("vision.ui.realSources"):""}</p>;
 const quick=<div className="env-item"><strong>{t("vision.ui.quickTitle")}</strong>{realStatus}<small>{t(scene?.autoVision===false?"vision.ui.autoPaused":"vision.ui.autoEnabled")}</small>{status?.block&&<p role="status">{t("vision.ui.quickBlock."+status.block)}</p>}<p>{t("vision.ui."+(filled===true?"fogReady":filled===false?"fogMissing":"fogUnknown"))}</p>
  <label>{t("vision.ui.ambient")} <select disabled={busy||!scene} value={ambient} onChange={e=>changeAmbient(e.target.value as RulesAmbient)}>{(["auto","bright","dim","dark"] as const).map(x=><option key={x} value={x}>{x==="auto"?t("vision.ui.followSolar"):t("environment.light."+x)}</option>)}</select></label>
  {resolved===null&&<small>{t("vision.ui.quickChooseLight")}</small>}
  <button type="button" className="env-primary" disabled={busy||!scene} onClick={startScene}>{t("vision.ui.quickStart")}</button>
  {scene&&scene.autoVision!==false&&<button type="button" disabled={busy} onClick={pauseAuto}>{t("vision.ui.autoPause")}</button>}
  <small>{t("vision.ui.quickHelp")}</small>{message&&<p role="status">{message}</p>}{error&&<p role="alert">{tr("state.error")}</p>}
 </div>;
 if(gm&&compact)return quick;
 return <section className="core-ws-surface core-ws-section"><h2>{tr("title")}</h2>
  {gm?<>{quick}<p>{t("vision.ui.setupIntro")}</p><div className="env-item"><strong>1. {t("vision.ui.walls")}</strong><p>{t("environment.architecture."+(scene?.native?"nativeEnabled":"nativeDisabled"))}</p><button type="button" disabled={busy||!scene} onClick={walls}>{t("environment.architecture."+(scene?.native?"nativeStop":"nativeStart"))}</button>{message&&<small role="status">{message}</small>}</div><div className="env-item"><strong>2. {t("vision.ui.fog")}</strong><p>{t("vision.ui."+(filled===true?"fogReady":filled===false?"fogMissing":"fogUnknown"))}</p></div><div className="env-item"><strong>3. {t("vision.ui.ambient")}</strong><select disabled={busy||!scene} value={ambient} onChange={e=>changeAmbient(e.target.value as RulesAmbient)}>{(["auto","bright","dim","dark"] as const).map(x=><option key={x} value={x}>{x==="auto"?t("vision.ui.followSolar"):t("environment.light."+x)}</option>)}</select><small>{t("vision.ui.ambientHelp")}</small><p role="status">{t("vision.ui.resolvedAmbient")} : {resolved===null?t("vision.ui.awaitSolar"):t("environment.light."+resolved)}</p><label><input type="checkbox" disabled={busy||!scene} checked={scene?.nativeLighting===true} onChange={toggleLighting}/>{t("vision.ui.nativeLighting")}</label><small>{t("vision.ui.nativeLightingHelp")}</small>{ambient==="dark"&&<><label><input type="checkbox" disabled={busy||!scene} checked={scene?.magicalDarkness===true} onChange={changeMagic}/>{t("vision.ui.magicalDarkness")}</label><small>{t("vision.ui.magicalDarknessHelp")}</small></>}<EnvironmentDisclosure label={t("vision.ui.perceptionWeather")}><label>{t("vision.ui.sightLimit")} <select disabled={busy||!scene} value={scene?.sightLimit??0} onChange={e=>changeSight(Number(e.target.value))}><option value={0}>{t("vision.ui.noSightLimit")}</option>{SIGHT_LIMITS.map(n=><option key={n} value={n}>{n} {t("environment.lights.grid")}</option>)}</select></label><small>{t("vision.ui.sightLimitHelp")}</small><label><input type="checkbox" disabled={busy||!scene} checked={scene?.sceneConcealment===true} onChange={changeConcealment}/>{t("vision.ui.sceneConcealment")}</label><small>{t("vision.ui.sceneConcealmentHelp")}</small></EnvironmentDisclosure></div><div className="env-item"><strong>4. {t("vision.ui.sharing")}</strong><select disabled={busy||!scene} value={scene?.sharing??"individual"} onChange={e=>changeSharing(e.target.value)}>{["individual","party","group"].map(x=><option key={x} value={x}>{t("vision.ui.mode."+x)}</option>)}</select><small>{t("vision.ui.shareHelp")}</small></div><div className="env-item"><strong>5. {t("vision.ui.activation")}</strong><p>{tr(scene?.playerVision?"enabled":"disabled")}</p><button className="env-primary" type="button" disabled={busy||!scene||(!scene.playerVision&&(!scene.native||filled!==true||resolved===null))} onClick={()=>void toggle()}>{tr(scene?.playerVision?"stop":"start")}</button></div><EnvironmentDisclosure label={t("vision.ui.requirements")}><p>{tr("help")}</p><small>{tr("gmLocal")}</small></EnvironmentDisclosure></>:<><p>{tr("playerHelp")}</p><p role="status">{tr("state."+(status?.state??"off"))}{status?.state==="active"?" · "+status.count:""}</p>{status?.state==="active"&&((status.brightPatches??0)+(status.dimPatches??0)>0)&&<small>{t("vision.ui.brightPatches")} : {status.brightPatches??0} · {t("vision.ui.dimPatches")} : {status.dimPatches??0}</small>}</>}
  {error&&<p role="alert">{tr("state.error")}</p>}
 </section>;
}
