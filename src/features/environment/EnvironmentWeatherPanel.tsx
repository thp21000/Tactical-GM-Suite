import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneMetadata,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {jsonBytes,ROOM_LIMIT_BYTES} from "../../core/storage/roomBudget";
import {WEATHER_SCENE_KEY,LOCAL_WEATHER_KEY,WEATHER_KINDS,MAX_EFFECTS,emptyWeather,parseWeather,qualityOf,calendarWeather,manualWeather,type WeatherScene,type WeatherQuality,type WeatherKind} from "./weatherSceneModel";
export function EnvironmentWeatherPanel({obr,gm,suggested,calendarEnabled}:{obr:ObrReadyState;gm:boolean;suggested:readonly string[];calendarEnabled:boolean}){
 const {t}=useI18n();
 const [quality,setQuality]=useState<WeatherQuality>(()=>qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY)));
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
 const changeQuality=(value:WeatherQuality)=>{try{localStorage.setItem(LOCAL_WEATHER_KEY,value);setQuality(value);}catch{setStatus("error");}};
 const toggle=(kind:WeatherKind)=>setDraft(old=>({...old,levels:undefined,kinds:old.kinds.includes(kind)?old.kinds.filter(x=>x!==kind):old.kinds.length<MAX_EFFECTS?[...old.kinds,kind]:old.kinds}));
 const save=async(next:WeatherScene,follow=false)=>{
  if(!gm||!ready||busy)return;
  const scene=generation.current,room=OBR.room.id;
  const current=()=>scene===generation.current&&room===OBR.room.id;
  setBusy(true);setStatus("");
  try{
   if(!current()||await OBR.player.getRole()!=="GM"||!current()||!await OBR.scene.isReady()||!current())throw Error("scope");
   const metadata=await OBR.scene.getMetadata();if(!current())throw Error("scope");
   const self=follow?await OBR.player.getId():undefined;
   if(!current())throw Error("scope");
   const value=parseWeather(follow?{...parseWeather(metadata[WEATHER_SCENE_KEY]),auto:{owner:self}}:next);
   if(jsonBytes({...metadata,[WEATHER_SCENE_KEY]:value})>=ROOM_LIMIT_BYTES)throw Error("quota");
   if(JSON.stringify(metadata[WEATHER_SCENE_KEY])!==JSON.stringify(value)){
    if(await OBR.player.getRole()!=="GM"||!current())throw Error("scope");
    await OBR.scene.setMetadata({[WEATHER_SCENE_KEY]:value});
   }
   if(current()){saved.current=JSON.stringify(value);setDraft(value);setStatus("saved");}
  }catch{if(current())setStatus("error");}finally{setBusy(false);}
 };
 return <section className="core-ws-surface core-ws-section">
  <h2>{t("environment.render.title")}</h2>
  <label>{t("environment.render.quality")} <select value={quality} onChange={event=>changeQuality(event.target.value as WeatherQuality)}>{(["off","low","medium","high"] as const).map(x=><option key={x} value={x}>{t("environment.render."+x)}</option>)}</select></label>
  {gm&&<><p>{t("environment.render.help")}</p>{!ready?<p role="status">{t("environment.render.noScene")}</p>:<>
   <p role="status">{t(draft.auto?"environment.render.autoActive":"environment.render.manualActive")}</p>
   <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
    <button type="button" disabled={busy||!calendarEnabled} onClick={()=>void save(draft,true)}>{t("environment.render.follow")}</button>
    {draft.auto&&<button type="button" disabled={busy} onClick={()=>void save(manualWeather(draft))}>{t("environment.render.manual")}</button>}
   </div>
   <small>{t("environment.render.autoHint")}</small>
   {!calendarEnabled&&<p>{t("environment.render.calendarUnavailable")}</p>}
   {draft.auto?<p>{t("environment.render.autoMetrics")} {t("environment.render.intensity")}: {draft.intensity}%{draft.wind===undefined?"":" · "+t("environment.render.wind")+": "+draft.wind+" km/h"}</p>:<>
   <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:6}}>{WEATHER_KINDS.map(kind=><label key={kind}><input type="checkbox" checked={draft.kinds.includes(kind)} disabled={busy||(!draft.kinds.includes(kind)&&draft.kinds.length>=MAX_EFFECTS)} onChange={()=>toggle(kind)}/> {t("environment.render.kind."+kind)}</label>)}</div>
   <small>{t("environment.render.limit")}</small>
   <label>{t("environment.render.intensity")} {draft.intensity}% <input type="range" min={0} max={100} value={draft.intensity} disabled={busy} onChange={event=>setDraft(old=>({...old,levels:undefined,intensity:event.target.valueAsNumber}))}/></label>
   <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
    <button type="button" disabled={busy} onClick={()=>setDraft(old=>({...old,levels:undefined,wind:undefined,direction:undefined,kinds:calendarWeather(suggested)}))}>{t("environment.render.calendar")}</button>
    <button type="button" disabled={busy} onClick={()=>void save(draft)}>{t("environment.render.apply")}</button>
    <button type="button" disabled={busy} onClick={()=>void save(emptyWeather())}>{t("environment.render.clear")}</button>
   </div></>}</>}</>}
  {status&&<p role="status">{t("environment.render."+status)}</p>}
  <p className="core-ws-muted">{t("environment.render.experimental")}</p>
 </section>;
}
