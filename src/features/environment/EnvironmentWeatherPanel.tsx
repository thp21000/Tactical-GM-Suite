import {useEnvironmentDraft} from "./EnvironmentDraftGuard";
import {EnvironmentWeatherPicker} from "./EnvironmentWeatherPicker";
import {EnvironmentWeatherEffectEditor} from "./EnvironmentWeatherEffectEditor";
import {keepOverrides,type EffectSettings} from "./weatherEffectSettings";
import {commitEnvironmentScene} from "./environmentSceneWrite";
import {CloudRain,Check,Trash2,CalendarDays} from "lucide-react";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneMetadata,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {jsonBytes,ROOM_LIMIT_BYTES} from "../../core/storage/roomBudget";
import {WEATHER_SCENE_KEY,WEATHER_KINDS,MAX_EFFECTS,emptyWeather,parseWeather,calendarWeather,manualWeather,type WeatherScene,type WeatherKind} from "./weatherSceneModel";
export function EnvironmentWeatherPanel({obr,gm,suggested,calendarEnabled}:{obr:ObrReadyState;gm:boolean;suggested:readonly string[];calendarEnabled:boolean}){
 const {t}=useI18n();
 const [draft,setDraft]=useState<WeatherScene>(emptyWeather);
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
 const generation=useRef(0),saved=useRef("");
 useEffect(()=>{
  if(!obr.isAvailable||!obr.isReady)return;
  let active=true,revision=0;
  const apply=(value:unknown)=>{const next=parseWeather(value),sig=JSON.stringify(next);if(saved.current!==sig){saved.current=sig;setDraft(next);}};
  const refresh=async()=>{
   const request=++revision,scene=generation.current;
   try{const ok=await OBR.scene.isReady();if(!active||request!==revision||scene!==generation.current)return;
    setReady(ok);if(!ok)return;
    const metadata=await OBR.scene.getMetadata();if(active&&request===revision&&scene===generation.current)apply(metadata[WEATHER_SCENE_KEY]);
   }catch{if(active)setStatus("error");}
  };
  const offReady=subscribeSceneReady(()=>{generation.current++;saved.current="";setReady(false);setDraft(emptyWeather());setStatus("");void refresh();});
  const offMetadata=subscribeSceneMetadata(()=>{if(active)void refresh();});
  void refresh();
  return()=>{active=false;generation.current++;offReady();offMetadata();};
 },[obr.isAvailable,obr.isReady]);
 const toggle=(kind:WeatherKind)=>setDraft(old=>{const kinds=old.kinds.includes(kind)?old.kinds.filter(x=>x!==kind):old.kinds.length<MAX_EFFECTS?[...old.kinds,kind]:old.kinds;return {...old,kinds,levels:undefined,effects:keepOverrides(old.effects,kinds)};});
 const updateEffect=(kind:WeatherKind,settings:EffectSettings)=>setDraft(old=>({...old,effects:{...old.effects,[kind]:settings}}));
 const save=async(next:WeatherScene,follow=false)=>{
  if(!gm||!ready||busy)return;
  const scene=generation.current,room=OBR.room.id;
  const current=()=>scene===generation.current&&room===OBR.room.id;
  setBusy(true);setStatus("");
  try{
   if(!current()||await OBR.player.getRole()!=="GM"||!current()||!await OBR.scene.isReady()||!current())throw Error("scope");
   const metadata=await OBR.scene.getMetadata();if(!current())throw Error("scope");
   if(!follow&&saved.current!==JSON.stringify(parseWeather(metadata[WEATHER_SCENE_KEY])))throw Error("conflict");
   const self=follow?await OBR.player.getId():undefined;
   if(!current())throw Error("scope");
   const value=parseWeather(follow?{...parseWeather(metadata[WEATHER_SCENE_KEY]),auto:{owner:self}}:next);
   if(jsonBytes({...metadata,[WEATHER_SCENE_KEY]:value})>=ROOM_LIMIT_BYTES)throw Error("quota");
   if(JSON.stringify(metadata[WEATHER_SCENE_KEY])!==JSON.stringify(value)){
    if(await OBR.player.getRole()!=="GM"||!current())throw Error("scope");
    if(!await commitEnvironmentScene({[WEATHER_SCENE_KEY]:metadata[WEATHER_SCENE_KEY]},{[WEATHER_SCENE_KEY]:value},current))throw Error("conflict");
   }
   if(current()){saved.current=JSON.stringify(value);setDraft(value);setStatus("saved");}
  }catch{if(current())setStatus("error");}finally{setBusy(false);}
 };
 useEnvironmentDraft(gm&&ready&&!!saved.current&&JSON.stringify(draft)!==saved.current,busy);
 return <section className="core-ws-surface core-ws-section">
  <h2><CloudRain size={16} aria-hidden="true"/>{t("environment.render.title")}</h2>
  {gm&&<>{!ready?<p role="status">{t("environment.render.noScene")}</p>:<>
   <p role="status">{t(draft.auto?"environment.render.autoActive":"environment.render.manualActive")}</p>
   <div className="core-ws-actions">
    <button type="button" className={!draft.auto?"env-primary":""} disabled={busy||!calendarEnabled} onClick={()=>void save(draft,true)}><CalendarDays size={14}/>{t("environment.render.follow")}</button>
    {draft.auto&&<button type="button" disabled={busy} onClick={()=>void save(manualWeather(draft))}>{t("environment.render.manual")}</button>}
   </div>
   <EnvironmentDisclosure label={t("environment.ui.calendarDetails")}><small>{t("environment.render.autoHint")}</small></EnvironmentDisclosure>
   {!calendarEnabled&&<p>{t("environment.render.calendarUnavailable")}</p>}
   {draft.auto?<p>{t("environment.render.autoMetrics")} {t("environment.render.intensity")}: {draft.intensity}%{draft.wind===undefined?"":" · "+t("environment.render.wind")+": "+draft.wind+" km/h"}</p>:<>
   <EnvironmentWeatherPicker kinds={draft.kinds} disabled={busy} onToggle={toggle}/>
   <small>{t("environment.render.limit")}</small>
   <label>{t("environment.render.intensity")} {draft.intensity}% <input type="range" min={0} max={100} value={draft.intensity} disabled={busy} onChange={event=>setDraft(old=>({...old,levels:undefined,intensity:event.target.valueAsNumber}))}/></label>
   <label>{t("environment.weatherAdvanced.style")}<select disabled={busy} value={draft.style??"realistic"} onChange={e=>setDraft(old=>({...old,style:e.target.value as WeatherScene["style"]}))}><option value="realistic">{t("environment.weatherAdvanced.realistic")}</option><option value="cartoon">{t("environment.weatherAdvanced.cartoon")}</option></select></label>
   {draft.kinds.length>0&&<EnvironmentDisclosure label={t("environment.ui.weatherCustomize")}>{draft.kinds.map(kind=><EnvironmentWeatherEffectEditor key={kind} kind={kind} settings={draft.effects?.[kind]} intensity={draft.levels?.[kind]??draft.intensity} disabled={busy} onChange={settings=>updateEffect(kind,settings)}/>)}</EnvironmentDisclosure>}
   <div className="core-ws-actions">
    <button type="button" disabled={busy} onClick={()=>setDraft(old=>{const kinds=calendarWeather(suggested);return {...old,levels:undefined,wind:undefined,direction:undefined,kinds,effects:keepOverrides(old.effects,kinds)};})}>{t("environment.render.calendar")}</button>
    <button type="button" className="env-primary" disabled={busy} onClick={()=>void save(draft)}><Check size={14}/>{t("environment.render.apply")}</button>
    <button type="button" disabled={busy} onClick={()=>void save(emptyWeather())}><Trash2 size={14}/>{t("environment.render.clear")}</button>
   </div></>}</>}</>}
  {status&&<p role="status">{t("environment.render."+status)}</p>}
  <EnvironmentDisclosure label={t("environment.ui.details")}><p>{t("environment.render.help")}</p><p>{t("environment.render.experimental")}</p></EnvironmentDisclosure>
 </section>;
}
