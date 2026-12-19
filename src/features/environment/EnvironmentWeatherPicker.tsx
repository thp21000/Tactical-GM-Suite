import {CloudRain,Snowflake,CloudHail,CloudFog,Wind,Flame,Leaf,Sparkles,Cloud,Sun,Star,CircleDot,Check,Settings2} from "lucide-react";
import {useI18n} from "../../i18n";
import {WEATHER_KINDS,MAX_EFFECTS,type WeatherKind} from "./weatherSceneModel";
const ICONS={rain:CloudRain,snow:Snowflake,hail:CloudHail,fog:CloudFog,sand:Wind,wind:Wind,embers:Flame,leaves:Leaf,fireflies:Sparkles,clouds:Cloud,sunrays:Sun,stars:Star,bubbles:CircleDot} as const;
export function WeatherGlyph({kind,size=20}:{kind:WeatherKind;size?:number}){
 const Icon=ICONS[kind];return <Icon size={size} aria-hidden="true"/>;
}
export function EnvironmentWeatherPicker({kinds,disabled,onToggle,onSettings,openSettings}:{kinds:readonly WeatherKind[];disabled:boolean;onToggle:(kind:WeatherKind)=>void;onSettings?:(kind:WeatherKind)=>void;openSettings?:WeatherKind|null}){
 const {t}=useI18n();
 return <div className="env-weather-tiles" role="group" aria-label={t("environment.weather")}>{WEATHER_KINDS.map(kind=>{
  const selected=kinds.includes(kind);
  return <div key={kind} className="env-weather-tile"><button type="button" aria-pressed={selected} disabled={disabled||!selected&&kinds.length>=MAX_EFFECTS} onClick={()=>onToggle(kind)}><WeatherGlyph kind={kind}/><span>{t("environment.render.kind."+kind)}</span>{selected&&<Check className="env-tile-check" size={12} aria-hidden="true"/>}</button>{selected&&onSettings&&<button type="button" className="env-weather-gear" aria-label={t("environment.render.effectSettings")+" — "+t("environment.render.kind."+kind)} aria-expanded={openSettings===kind} disabled={disabled} onClick={()=>onSettings(kind)}><Settings2 size={13}/></button>}</div>;
 })}</div>;
}
