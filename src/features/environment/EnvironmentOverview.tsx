import {Pause,Play,AlertTriangle} from "lucide-react";
import {useRef} from "react";
import {LOCAL_WEATHER_KEY,qualityOf} from "./weatherSceneModel";
import {reducedMotion} from "./environmentLocalSafety";
import {LOCAL_FX_REDUCE} from "./environmentFxModel";
import {PAUSE_KEY,isPaused} from "./environmentSafetyModel";
import {commitEnvironmentScene} from "./environmentSceneWrite";
import {useEffect,useState} from "react";
import OBR,{type Metadata} from "@owlbear-rodeo/sdk";
import {CloudSun,Sun,Eye,Layers,Lightbulb,Timer,Moon,Sunrise,Sunset} from "lucide-react";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneMetadata,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {useI18n} from "../../i18n";
import {effectiveEnvironment} from "./contextAmbienceModel";
import {createContextExpiry} from "./contextAmbienceService";
import {phaseLight} from "./environmentModel";
import {deriveSolar,solarSceneType} from "./solarModel";
import {ZONE_SCENE_KEY,parseZones} from "./zoneModel";
import {LIGHT_SCENE_KEY,parseLights} from "./lightModel";
export function EnvironmentOverview({obr,gm}:{obr:ObrReadyState;gm:boolean}){
 const {t}=useI18n();
 const [local,setLocal]=useState(()=>({quality:qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY)),reduced:reducedMotion()}));
 useEffect(()=>{const media=window.matchMedia("(prefers-reduced-motion: reduce)");const update=()=>setLocal({quality:qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY)),reduced:reducedMotion()});const storage=(e:StorageEvent)=>{if(e.key===null||e.key===LOCAL_WEATHER_KEY||e.key===LOCAL_FX_REDUCE)update();};window.addEventListener("storage",storage);media.addEventListener("change",update);return()=>{window.removeEventListener("storage",storage);media.removeEventListener("change",update);};},[]);
 const [meta,setMeta]=useState<Metadata|null>(null),[failed,setFailed]=useState(false),[now,setNow]=useState(Date.now);
 const [busy,setBusy]=useState(false),[error,setError]=useState(false);const epoch=useRef(0),lock=useRef(false),role=useRef(gm);role.current=gm;
 useEffect(()=>{
  setMeta(null);setFailed(false);
  if(!obr.isAvailable||!obr.isReady)return;
  let live=true,rev=0,ready=false,latest:Metadata|null=null;
  const expiry=createContextExpiry(()=>setNow(Date.now()));
  const publish=(value:Metadata)=>{latest=value;setMeta(value);setNow(Date.now());setFailed(false);expiry.update(value);};
  const load=async()=>{
   const request=++rev,room=OBR.room.id,current=()=>live&&request===rev&&room===OBR.room.id;
   try{const ok=await OBR.scene.isReady();if(!current())return;ready=ok;if(!ok){setMeta(null);return;}const value=await OBR.scene.getMetadata();if(current())publish(value);}
   catch{if(current()){setMeta(null);setFailed(true);}}
  };
  const offReady=subscribeSceneReady(()=>{epoch.current++;rev++;ready=false;latest=null;expiry.clear();setMeta(null);void load();});
  const offMeta=subscribeSceneMetadata(value=>{if(live&&ready){rev++;publish(value);}});
  void load();return()=>{live=false;epoch.current++;rev++;expiry.clear();offReady();offMeta();};
 },[obr.isAvailable,obr.isReady,gm]);
 if(!meta)return <section className="core-ws-surface"><p role="status">{t(failed?"environment.render.error":"environment.ui.sceneUnavailable")}</p></section>;
 const paused=isPaused(meta);
 const togglePause=async()=>{
  if(!gm||lock.current)return;const generation=epoch.current,room=OBR.room.id,current=()=>role.current&&epoch.current===generation&&room===OBR.room.id;
  lock.current=true;setBusy(true);setError(false);
  try{const ok=await commitEnvironmentScene({[PAUSE_KEY]:meta[PAUSE_KEY]},{[PAUSE_KEY]:{v:1,paused:!paused}},current);if(current()&&!ok)setError(true);}
  catch{if(current())setError(true);}finally{lock.current=false;setBusy(false);}
 };
 const {weather,solar,ambient,context}=effectiveEnvironment(meta,now);
 const grade=solar.mode==="manual"?deriveSolar(solar):solar.mode==="auto"?solar.grade:null;
 const sceneType=solarSceneType(solar);
 const solarText=grade?t(grade.phase==="indoor"&&sceneType==="inside"?"environment.solar.sceneType.inside":"environment.phase."+grade.phase):t(solar.mode==="off"?"environment.solar.off":"environment.unknown");
 const SolarIcon=grade?.phase==="night"?Moon:grade?.phase==="dawn"?Sunrise:grade?.phase==="dusk"?Sunset:Sun;
 return <section className="core-ws-surface core-ws-section env-overview">
  <h2><CloudSun size={19} aria-hidden="true"/>{t("environment.ui.current")}</h2>
  {paused&&<p role="status" className="env-status"><Pause size={14}/>{t("environment.safety.paused")}</p>}
  {gm&&<button type="button" className="env-primary" disabled={busy} onClick={()=>void togglePause()}>{paused?<Play size={14}/>:<Pause size={14}/>} {t(paused?"environment.safety.resume":"environment.safety.pause")}</button>}
  {local.quality==="off"&&<p role="status" className="env-status"><AlertTriangle size={14}/>{t("environment.recovery.qualityOff")}</p>}
  {local.quality!=="off"&&local.reduced&&<p role="status" className="env-status"><AlertTriangle size={14}/>{t("environment.recovery.reduced")}</p>}
  {solar.mode==="auto"&&!grade&&<p role="status">{t("environment.recovery.noSolarGrade")}</p>}
  {error&&<p role="alert">{t("environment.render.error")}</p>}
  {context&&<p className="env-status"><Timer size={14} aria-hidden="true"/>{t("environment.context.active")} : <strong>{t("environment.context."+context.slot)}</strong></p>}
  <div className="env-summary-grid">
   <div><span><CloudSun size={14} aria-hidden="true"/>{t("environment.weather")}</span><strong>{weather.kinds.filter(k=>weather.effects?.[k]?.enabled!==false&&((!weather.auto?weather.effects?.[k]?.intensity:undefined)??weather.levels?.[k]??weather.intensity)>0).map(k=>t("environment.render.kind."+k)).join(", ")||t("environment.none")}</strong><small>{t(weather.auto?"environment.ui.automatic":"environment.ui.manual")}</small></div>
   <div><span><SolarIcon size={18} aria-hidden="true"/>{t("environment.solar.title")}</span><strong>{solarText}</strong>{grade&&<span className="env-light-meter" aria-label={t("environment.solar.brightness")+" "+Math.round(grade.brightness*100)+"%"}><i style={{width:Math.max(0,Math.min(100,grade.brightness*100))+"%"}}/></span>}<small>{t(solar.mode==="auto"?"environment.ui.automatic":solar.mode==="off"?"environment.solar.off":"environment.ui.manual")}</small>{solar.mode!=="off"&&<small>{sceneType==="auto"?t(grade?.phase==="indoor"?"environment.solar.sceneType.biomeUnderground":"environment.solar.sceneType.auto"):t("environment.solar.sceneType.source")+" : "+t("environment.solar.sceneType."+sceneType)}</small>}</div>
   <div><span><Eye size={14} aria-hidden="true"/>{t("environment.profiles.ambient")}</span><strong>{ambient==="auto"?(grade?t("environment.light."+(grade.rulesLight??phaseLight(grade.phase))):t("environment.unknown")):t("environment.light."+ambient)}</strong><small>{t("environment.ui.zoneOverrides")}</small></div>
   {gm&&<div><span><Layers size={14} aria-hidden="true"/>{t("environment.ui.map")}</span><strong>{parseZones(meta[ZONE_SCENE_KEY]).zones.filter(z=>z.enabled).length} {t("environment.ui.zoneCount")}</strong><small><Lightbulb size={12} aria-hidden="true"/>{parseLights(meta[LIGHT_SCENE_KEY]).lights.filter(l=>l.enabled).length} {t("environment.ui.lightCount")}</small></div>}
  </div>
  <details className="env-disclosure"><summary>{t("environment.ui.details")}</summary><div className="env-disclosure-body"><p>{t("environment.ui.sceneSummaryHelp")}</p>{gm&&<small>{t("environment.safety.pauseHelp")}</small>}</div></details>
 </section>;
}
