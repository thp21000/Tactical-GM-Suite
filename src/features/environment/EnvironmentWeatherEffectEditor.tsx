import {WeatherGlyph} from "./EnvironmentWeatherPicker";
import {useI18n} from "../../i18n";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {defaultEffect} from "./vendor/tempest/state";
import {NATURAL_TINTS,SHAPE_TINTS} from "./vendor/tempest/render/shaders";
import {EFFECT_OPTIONS,LEAF_FORMS,type EffectField,type EffectSettings} from "./weatherEffectSettings";
import type {WeatherKind} from "./weatherSceneModel";
type Props={kind:WeatherKind;settings?:EffectSettings;intensity:number;disabled:boolean;onChange:(settings:EffectSettings)=>void};
export function EnvironmentWeatherEffectEditor({kind,settings={},intensity,disabled,onChange}:Props){
 const {t}=useI18n(),tr=(k:string)=>t("environment.weatherAdvanced."+k),base=defaultEffect(kind,"scene",kind);
 const tint=kind==="leaves"?SHAPE_TINTS[settings.shape??"leaf"]:NATURAL_TINTS[kind];
 const natural="#"+[tint.x,tint.y,tint.z].map(v=>Math.round(v*255).toString(16).padStart(2,"0")).join("");
 const patch=(x:Partial<EffectSettings>)=>onChange({...settings,...x});
 const slider=(key:EffectField,value:number,min=0,max=100,step=5,suffix="%")=><label key={key} className="env-effect-slider"><span>{tr(key)}<output>{suffix==="x"?"×"+(value/100).toFixed(2).replace(/0+$/,"").replace(/\.$/,""):value+suffix}</output></span><input disabled={disabled} type="range" min={min} max={max} step={step} value={value} onChange={e=>patch({[key]:e.target.valueAsNumber})}/></label>;
 return <div className="env-item">
  <div className="env-item-heading"><strong><WeatherGlyph kind={kind} size={16}/>{t("environment.render.kind."+kind)}</strong></div>
  <label><input disabled={disabled} type="checkbox" checked={settings.enabled!==false} onChange={e=>patch({enabled:e.target.checked})}/>{tr("enabled")}</label>

   {kind!=="lightning"&&slider("direction",settings.direction??base.direction,0,359,1,"°")}
   {kind!=="lightning"&&slider("speed",settings.speed??Math.round(base.speed*100),25,300,5,"x")}
   {slider("intensity",settings.intensity??intensity)}
   {kind!=="lightning"&&slider("scale",settings.scale??Math.round(base.scale*100),25,400,5,"x")}
   {kind!=="heat"&&<><label>{tr("color")}<input type="color" disabled={disabled} value={settings.color??natural} onChange={e=>patch({color:e.target.value})}/></label>
   <button type="button" disabled={disabled||settings.color===undefined} onClick={()=>{const {color,...rest}=settings;onChange(rest);}}>{tr("naturalColor")}</button></>}
   {kind==="heat"&&<small>{tr("heatSafety")}</small>}
   {kind==="lightning"&&<small>{tr("lightningSafety")}</small>}
   {kind==="leaves"&&<label>{tr("shape")}<select disabled={disabled} value={settings.shape??"leaf"} onChange={e=>patch({shape:e.target.value as EffectSettings["shape"]})}>{LEAF_FORMS.map(s=><option key={s} value={s}>{tr(s)}</option>)}</select></label>}
   {slider("opacity",settings.opacity??Math.round(base.opacity*100))}
   {EFFECT_OPTIONS[kind].map(k=><label key={k}>{tr(k)} · {settings.options?.[k]??Math.round((base.options[k]??0)*100)}%<input disabled={disabled} type="range" min={0} max={100} step={5} value={settings.options?.[k]??Math.round((base.options[k]??0)*100)} onChange={e=>patch({options:{...settings.options,[k]:e.target.valueAsNumber}})}/></label>)}
   {kind!=="lightning"&&<EnvironmentDisclosure label={tr("naturalVariations")}>
   {slider("turbulence",settings.turbulence??Math.round(base.turbulence*100))}
   {slider("gusts",settings.gusts??Math.round(base.gusts*100))}
   {kind!=="heat"&&slider("variety",settings.variety??Math.round(base.variety*100))}
   {slider("patches",settings.patches??Math.round(base.patches*100))}
   </EnvironmentDisclosure>}
   <button type="button" disabled={disabled} onClick={()=>onChange({})}>{tr("reset")}</button>
 </div>;
}
