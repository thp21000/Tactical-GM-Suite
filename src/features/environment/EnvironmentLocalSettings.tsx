import {useEffect,useState} from "react";
import {Monitor,SlidersHorizontal} from "lucide-react";
import {useI18n} from "../../i18n";
import {LOCAL_WEATHER_KEY,qualityOf,type WeatherQuality} from "./weatherSceneModel";
import {LOCAL_FX_REDUCE} from "./environmentFxModel";
export function EnvironmentLocalSettings(){
 const {t}=useI18n();
 const [quality,setQuality]=useState<WeatherQuality>(()=>{try{return qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY));}catch{return "medium";}});
 const [reduce,setReduce]=useState(()=>{try{return localStorage.getItem(LOCAL_FX_REDUCE)==="1";}catch{return false;}});
 const [systemReduce,setSystemReduce]=useState(()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches);
 const [error,setError]=useState(false);
 useEffect(()=>{
  const media=window.matchMedia("(prefers-reduced-motion: reduce)"),refresh=()=>setSystemReduce(media.matches);
  media.addEventListener("change",refresh);
  const storage=(e:StorageEvent)=>{try{if(e.key===null||e.key===LOCAL_WEATHER_KEY)setQuality(qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY)));if(e.key===null||e.key===LOCAL_FX_REDUCE)setReduce(localStorage.getItem(LOCAL_FX_REDUCE)==="1");}catch{setError(true);}};
  window.addEventListener("storage",storage);
  return()=>{media.removeEventListener("change",refresh);window.removeEventListener("storage",storage);};
 },[]);
 const change=(value:WeatherQuality)=>{try{localStorage.setItem(LOCAL_WEATHER_KEY,value);setQuality(value);setError(false);}catch{setError(true);}};
 const toggle=(value:boolean)=>{try{localStorage.setItem(LOCAL_FX_REDUCE,value?"1":"0");setReduce(value);setError(false);}catch{setError(true);}};
 return <section className="core-ws-surface core-ws-section">
  <h2><Monitor size={16} aria-hidden="true"/>{t("environment.ui.localTitle")}</h2><p>{t("environment.ui.localHelp")}</p>
  <label className="env-field">{t("environment.render.quality")}<select value={quality} onChange={e=>change(e.target.value as WeatherQuality)}>{(["off","low","medium","high"] as const).map(x=><option key={x} value={x}>{t("environment.render."+x)}</option>)}</select></label>
  <label className="env-check"><input type="checkbox" checked={reduce} onChange={e=>toggle(e.target.checked)}/>{t("environment.fx.reduce")}</label>
  {systemReduce&&<p>{t("environment.fx.systemReduce")}</p>}
  {quality==="off"&&<p className="env-status"><SlidersHorizontal size={14} aria-hidden="true"/>{t("environment.ui.qualityOff")}</p>}
  {error&&<p role="alert" className="core-ws-error">{t("environment.render.error")}</p>}
 </section>;
}
