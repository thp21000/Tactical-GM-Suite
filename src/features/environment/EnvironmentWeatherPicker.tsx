import {useState} from "react";
import {EnvironmentCatalogToolbar} from "./EnvironmentCatalogToolbar";
import {catalogMatches} from "./environmentCatalogSearch";
import {EnvironmentPreviewArt} from "./EnvironmentPreviewArt";
import {CloudRain,Snowflake,CloudHail,CloudFog,Wind,Flame,Leaf,Sparkles,Cloud,Sun,Star,CircleDot,Check,Settings,Plus,Minus,ThermometerSun,Zap} from "lucide-react";
import {useI18n} from "../../i18n";
import {WEATHER_KINDS,MAX_EFFECTS,type WeatherKind,type WeatherScene} from "./weatherSceneModel";
const ICONS={rain:CloudRain,snow:Snowflake,hail:CloudHail,fog:CloudFog,sand:Wind,wind:Wind,embers:Flame,leaves:Leaf,fireflies:Sparkles,clouds:Cloud,sunrays:Sun,stars:Star,bubbles:CircleDot,heat:ThermometerSun,lightning:Zap} as const;
export function WeatherGlyph({kind,size=20}:{kind:WeatherKind;size?:number}){
 const Icon=ICONS[kind];return <Icon size={size} aria-hidden="true"/>;
}
export function EnvironmentWeatherPicker({kinds,disabled,onToggle,onSettings,openSettings,preview}:{kinds:readonly WeatherKind[];disabled:boolean;onToggle:(kind:WeatherKind)=>void;onSettings?:(kind:WeatherKind)=>void;openSettings?:WeatherKind|null;preview?:WeatherScene}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.render."+key);
 const [query,setQuery]=useState(""),[filter,setFilter]=useState("");
 const list=WEATHER_KINDS.filter(kind=>(filter!=="selected"||kinds.includes(kind))&&catalogMatches(query,tr("kind."+kind)));
 if(preview)return <><EnvironmentCatalogToolbar query={query} onQuery={setQuery} count={list.length} total={WEATHER_KINDS.length} disabled={disabled} filter={filter} onFilter={setFilter} choices={[{value:"selected",label:t("environment.catalog.selectedOnly")}]}/><div className="env-library-grid env-preview-grid env-weather-catalog" role="group" aria-label={t("environment.weather")}>
  {list.map(kind=>{
   const selected=kinds.includes(kind),locked=disabled||!selected&&kinds.length>=MAX_EFFECTS,label=tr("kind."+kind);
   const settings=preview.effects?.[kind],intensity=settings?.intensity??preview.levels?.[kind]??preview.intensity;
   const action=tr(selected?"removeEffect":"selectEffect");
   return <div key={kind} className="env-preview-card" data-selected={selected}>
    <button type="button" className="env-preview-tile" disabled={locked} aria-pressed={selected} onClick={()=>onToggle(kind)}>
     <EnvironmentPreviewArt collection="weather" id={kind} selected={selected}><WeatherGlyph kind={kind} size={34}/></EnvironmentPreviewArt>
     <span className="env-preview-card-copy"><strong>{label}</strong><small>{selected?(settings?.enabled===false?tr("effectPaused"):tr("effectIntensity")+" "+intensity+"%"):tr("effectNotSelected")}</small></span>
     <span className="env-preview-meta env-weather-level" aria-hidden="true">{selected&&settings?.enabled!==false&&<span className="env-weather-level-track"><span style={{width:intensity+"%"}}/></span>}</span>
    </button>
    <div className="env-preview-card-actions">
     <button type="button" className="env-preview-action" disabled={locked} aria-label={action+" — "+label} onClick={()=>onToggle(kind)}>{selected?<Minus size={13} aria-hidden="true"/>:<Plus size={13} aria-hidden="true"/>}{action}</button>
     {onSettings&&<button type="button" className="env-preview-gear" disabled={disabled||!selected} aria-label={tr("effectSettings")+" — "+label} title={tr("effectSettings")} aria-expanded={selected&&openSettings===kind} onClick={()=>onSettings(kind)}><Settings size={15} aria-hidden="true"/></button>}
    </div>
   </div>;
  })}
 </div></>;
 return <div className="env-weather-tiles" role="group" aria-label={t("environment.weather")}>{WEATHER_KINDS.map(kind=>{
  const selected=kinds.includes(kind);
  return <div key={kind} className="env-weather-tile"><button type="button" aria-pressed={selected} disabled={disabled||!selected&&kinds.length>=MAX_EFFECTS} onClick={()=>onToggle(kind)}><WeatherGlyph kind={kind}/><span>{t("environment.render.kind."+kind)}</span>{selected&&<Check className="env-tile-check" size={12} aria-hidden="true"/>}</button>{selected&&onSettings&&<button type="button" className="env-weather-gear" aria-label={t("environment.render.effectSettings")+" — "+t("environment.render.kind."+kind)} aria-expanded={openSettings===kind} disabled={disabled} onClick={()=>onSettings(kind)}><Settings size={13}/></button>}</div>;
 })}</div>;
}
