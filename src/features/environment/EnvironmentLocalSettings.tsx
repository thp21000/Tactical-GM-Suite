import {useEffect,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {requestRenderRefresh,readMotionMode} from "./environmentLocalSafety";
import {Monitor,SlidersHorizontal,RefreshCw,Settings2,Sparkles,Leaf} from "lucide-react";
import {useI18n} from "../../i18n";
import {LOCAL_WEATHER_KEY,qualityOf,type WeatherQuality} from "./weatherSceneModel";
import {LOCAL_FX_REDUCE} from "./environmentFxModel";
import {effectiveReducedMotion,type MotionMode} from "./environmentSafetyModel";
export function EnvironmentLocalSettings(){
 const {t}=useI18n();
 const [quality,setQuality]=useState<WeatherQuality>(()=>{try{return qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY));}catch{return "medium";}});
 const [motion,setMotion]=useState(readMotionMode);
 const [systemReduce,setSystemReduce]=useState(()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches);
 const [error,setError]=useState(false),[repair,setRepair]=useState("");
 useEffect(()=>{
  const media=window.matchMedia("(prefers-reduced-motion: reduce)"),refresh=()=>setSystemReduce(media.matches);
  media.addEventListener("change",refresh);
  const storage=(e:StorageEvent)=>{try{if(e.key===null||e.key===LOCAL_WEATHER_KEY)setQuality(qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY)));if(e.key===null||e.key===LOCAL_FX_REDUCE)setMotion(readMotionMode());}catch{setError(true);}};
  window.addEventListener("storage",storage);
  return()=>{media.removeEventListener("change",refresh);window.removeEventListener("storage",storage);};
 },[]);
 const change=(value:WeatherQuality)=>{try{localStorage.setItem(LOCAL_WEATHER_KEY,value);setQuality(value);setError(false);}catch{setError(true);}};
 const changeMotion=(value:MotionMode)=>{try{localStorage.setItem(LOCAL_FX_REDUCE,value);setMotion(value);setError(false);}catch{setError(true);}};
 const reduced=effectiveReducedMotion(motion,systemReduce);
 return <section className="core-ws-surface core-ws-section">
  <h2><Monitor size={16} aria-hidden="true"/>{t("environment.ui.localTitle")}</h2><p>{t("environment.ui.localHelp")}</p>
  <strong>{t("environment.render.quality")}</strong><div className="env-quality-grid" role="group" aria-label={t("environment.render.quality")}>{(["off","low","medium","high"] as const).map((x,i)=><button type="button" key={x} aria-pressed={quality===x} onClick={()=>change(x)}><span className="env-quality-bars" aria-hidden="true">{[1,2,3].map(n=><i key={n} data-active={n<=i} style={{height:6+n*4}}/>)}</span>{t("environment.render."+x)}</button>)}</div>
  <strong>{t("environment.motion.title")}</strong>
  <div className="env-quality-grid env-motion-grid" role="group" aria-label={t("environment.motion.title")}>
   {([["system",Settings2],["full",Sparkles],["reduced",Leaf]] as const).map(([mode,Icon])=><button type="button" key={mode} aria-pressed={motion===mode} onClick={()=>changeMotion(mode)}><Icon size={20} aria-hidden="true"/>{t("environment.motion."+mode)}</button>)}
  </div>
  <p>{t("environment.motion.effective")} : <strong>{t(reduced?"environment.motion.reduced":"environment.motion.full")}</strong></p>
  {systemReduce&&<p>{t(motion==="full"?"environment.motion.override":motion==="system"?"environment.fx.systemReduce":"environment.motion.systemAlso")}</p>}
  {reduced&&<small>{t("environment.fx.reduce")}</small>}
  <small>{t("environment.motion.help")}</small>
  {quality==="off"&&<p className="env-status"><SlidersHorizontal size={14} aria-hidden="true"/>{t("environment.ui.qualityOff")}</p>}
  <button type="button" disabled={!OBR.isAvailable||!OBR.isReady} onClick={()=>setRepair(requestRenderRefresh(OBR.room.id)?"requested":"failed")}><RefreshCw size={14}/>{t("environment.recovery.refresh")}</button>
  <small>{t("environment.recovery.help")}</small>
  {repair&&<p role="status">{t("environment.recovery."+repair)}</p>}
  {error&&<p role="alert" className="core-ws-error">{t("environment.render.error")}</p>}
 </section>;
}
