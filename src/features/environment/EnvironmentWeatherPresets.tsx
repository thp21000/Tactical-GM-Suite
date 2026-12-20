import {EnvironmentCatalogToolbar} from "./EnvironmentCatalogToolbar";
import {catalogMatches} from "./environmentCatalogSearch";
import {useState} from "react";
import {Check} from "lucide-react";
import {useI18n} from "../../i18n";
import {EnvironmentPreviewArt} from "./EnvironmentPreviewArt";
import {WeatherGlyph} from "./EnvironmentWeatherPicker";
import {WEATHER_PRESETS,WEATHER_PRESET_CATEGORIES,weatherPresetDraft,type WeatherPresetCategory} from "./weatherPresetCatalog";
import type {WeatherScene,WeatherKind} from "./weatherSceneModel";
type Props={draft:WeatherScene;disabled:boolean;onChoose:(next:WeatherScene)=>void};
export function EnvironmentWeatherPresets({draft,disabled,onChoose}:Props){
 const {t}=useI18n(),tr=(key:string)=>t("environment.weatherPresets."+key);
 const [category,setCategory]=useState<WeatherPresetCategory|"">(""),[query,setQuery]=useState("");
 const list=WEATHER_PRESETS.filter(p=>(!category||p.category===category)&&catalogMatches(query,tr("preset."+p.id),tr(p.category),...Object.keys(p.effects).map(kind=>t("environment.render.kind."+kind))));
 return <div className="env-weather-presets">
  <small>{tr("help")}</small>
  <EnvironmentCatalogToolbar query={query} onQuery={setQuery} count={list.length} total={WEATHER_PRESETS.length} disabled={disabled} filter={category} onFilter={value=>setCategory(value as WeatherPresetCategory|"")} filterLabel={tr("category")} choices={WEATHER_PRESET_CATEGORIES.map(c=>({value:c,label:tr(c)}))}/>
  <div className="env-library-grid env-preview-grid" role="group" aria-label={tr("title")}>
   {list.map(p=>{const kinds=Object.keys(p.effects) as WeatherKind[],label=tr("preset."+p.id);const load=()=>{const next=weatherPresetDraft(p.id,draft);if(next)onChoose(next);};
    return <div key={p.id} className="env-preview-card">
     <button type="button" className="env-preview-tile" disabled={disabled} onClick={load}>
      <EnvironmentPreviewArt collection="weatherPreset" id={p.id} fallbackWeather={p.art} selected={false}><WeatherGlyph kind={p.art} size={34}/></EnvironmentPreviewArt>
      <span className="env-preview-card-copy"><strong>{label}</strong><small>{tr(p.category)}</small></span>
      <span className="env-preview-meta" title={kinds.map(k=>t("environment.render.kind."+k)).join(" · ")}>{kinds.map(k=><WeatherGlyph key={k} kind={k} size={14}/>)}</span>
     </button>
     <div className="env-weather-preset-action"><button type="button" className="env-preview-action" disabled={disabled} aria-label={tr("load")+" — "+label} onClick={load}><Check size={13} aria-hidden="true"/>{tr("load")}</button></div>
    </div>;
   })}
  </div>
 </div>;
}
