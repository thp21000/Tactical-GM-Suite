import {EnvironmentWeatherPresets} from "./EnvironmentWeatherPresets";
import {WEATHER_PRESETS} from "./weatherPresetCatalog";
import {SectionTabs} from "../../shared/components/SectionTabs";
import {useEnvironmentDraft} from "./EnvironmentDraftGuard";
import {EnvironmentWeatherPicker} from "./EnvironmentWeatherPicker";
import {EnvironmentWeatherEffectEditor} from "./EnvironmentWeatherEffectEditor";
import {keepOverrides} from "./weatherEffectSettings";
import {commitEnvironmentScene} from "./environmentSceneWrite";
import {CloudRain,CalendarDays,Check,Undo2} from "lucide-react";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneMetadata,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {WEATHER_SCENE_KEY,emptyWeather,parseWeather,parseWeatherRecord,calendarWeather,manualWeather,MAX_EFFECTS,WEATHER_KINDS,type WeatherScene,type WeatherKind} from "./weatherSceneModel";
import {ZONE_SCENE_KEY,emptyZones,parseZones,type ZoneScene} from "./zoneModel";
import {scopeWeather,scopeWeatherSignature,toggleWeatherEffect,patchWeatherEffect,setScopedZoneWeather} from "./weatherScopeModel";
import {writeZones} from "./zoneSceneService";
import {readableEnvironmentRecord} from "./environmentSceneIntegrity";
import {equalCanonical} from "./ambienceModel";
export function EnvironmentWeatherPanel({obr,gm,suggested,calendarEnabled}:{obr:ObrReadyState;gm:boolean;suggested:readonly string[];calendarEnabled:boolean}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.render."+key);
 const [draft,setDraft]=useState<WeatherScene>(emptyWeather),[global,setGlobal]=useState<WeatherScene>(emptyWeather),[zones,setZones]=useState<ZoneScene>(emptyZones);
 const [catalog,setCatalog]=useState<"effects"|"presets">("effects");
 const [scope,setScope]=useState(""),[editor,setEditor]=useState<WeatherKind|null>(null);
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
 const editorPanel=useRef<HTMLDivElement>(null),writeLock=useRef(false);
 useEffect(()=>{if(editor)editorPanel.current?.scrollIntoView({block:"nearest"});},[editor,catalog]);
 const generation=useRef(0),saved=useRef<string|null>(null),loaded=useRef(""),scopeRef=useRef(""),draftRef=useRef(draft);
 draftRef.current=draft;scopeRef.current=scope;
 const load=(g:WeatherScene,z:ZoneScene,id:string)=>{const next=scopeWeather(g,z,id)??emptyWeather();saved.current=scopeWeatherSignature(g,z,id);loaded.current=JSON.stringify(next);draftRef.current=next;setDraft(next);};
 useEffect(()=>{
  if(!obr.isAvailable||!obr.isReady)return;
  let active=true,revision=0;
  const refresh=async()=>{
   const request=++revision,scene=generation.current;
   try{const ok=await OBR.scene.isReady();if(!active||request!==revision||scene!==generation.current)return;
    if(!ok){setReady(false);return;}
    const metadata=await OBR.scene.getMetadata();if(!active||request!==revision||scene!==generation.current)return;
    const g=parseWeather(metadata[WEATHER_SCENE_KEY]),z=parseZones(metadata[ZONE_SCENE_KEY]);
    setGlobal(g);setZones(z);setReady(true);
    const id=scopeRef.current,sig=scopeWeatherSignature(g,z,id);
    if(sig===null){scopeRef.current="";setScope("");setEditor(null);load(g,z,"");setStatus("scopeRemoved");}
    else if(sig!==saved.current){if(JSON.stringify(draftRef.current)===loaded.current||saved.current===null)load(g,z,id);else setStatus("scopeConflict");}
   }catch{if(active)setStatus("error");}
  };
  const offReady=subscribeSceneReady(()=>{generation.current++;saved.current=null;loaded.current="";scopeRef.current="";setScope("");setEditor(null);setReady(false);setDraft(emptyWeather());setGlobal(emptyWeather());setZones(emptyZones());setStatus("");void refresh();});
  const offMetadata=subscribeSceneMetadata(()=>{if(active)void refresh();});
  void refresh();return()=>{active=false;generation.current++;offReady();offMetadata();};
 },[obr.isAvailable,obr.isReady]);
 const dirty=JSON.stringify(draft)!==loaded.current;
 const chooseScope=(id:string)=>{if(writeLock.current||busy||id===scope)return;if(dirty&&!window.confirm(t("environment.ui.discardNavigation")))return;scopeRef.current=id;setScope(id);setEditor(null);setStatus("");load(global,zones,id);};
 const save=async(next:WeatherScene|null,follow=false)=>{
  if(!gm||!ready||busy||writeLock.current)return false;
  const scene=generation.current,room=OBR.room.id,id=scope,expected=saved.current;
  const current=()=>scene===generation.current&&room===OBR.room.id&&scopeRef.current===id;
  writeLock.current=true;setBusy(true);setStatus("");
  try{
   if(!current()||await OBR.player.getRole()!=="GM"||!current()||!await OBR.scene.isReady()||!current())throw Error("scope");
   if(next&&!parseWeatherRecord(next))throw Error("invalidDraft");
   if(id){
    const value=await writeZones(current,old=>{if(scopeWeatherSignature(global,old,id)!==expected)throw Error("conflict");return setScopedZoneWeather(old,id,expected,next);});
    if(!value)throw Error("zoneConflictOrQuota");
    if(current()){setZones(value);load(global,value,id);setEditor(old=>old&&next?.kinds.includes(old)?old:null);setStatus("saved");}
    return current();
   }
   const metadata=await OBR.scene.getMetadata();if(!current())throw Error("scope");
   if(!readableEnvironmentRecord(WEATHER_SCENE_KEY,metadata[WEATHER_SCENE_KEY]))throw Error("invalidEnvironmentRecord");
   if(!follow&&expected!==scopeWeatherSignature(parseWeather(metadata[WEATHER_SCENE_KEY]),zones,""))throw Error("conflict");
   const self=follow?await OBR.player.getId():undefined;
   if(!current())throw Error("scope");
   const value=parseWeatherRecord(follow?{...parseWeather(metadata[WEATHER_SCENE_KEY]),auto:{owner:self}}:next??emptyWeather());if(!value)throw Error("invalidDraft");
   if(!equalCanonical(metadata[WEATHER_SCENE_KEY],value)){
    if(await OBR.player.getRole()!=="GM"||!current())throw Error("scope");
    if(!await commitEnvironmentScene({[WEATHER_SCENE_KEY]:metadata[WEATHER_SCENE_KEY]},{[WEATHER_SCENE_KEY]:value},current))throw Error("conflict");
   }
   if(current()){setGlobal(value);load(value,zones,"");setEditor(old=>old&&value.kinds.includes(old)&&!value.auto?old:null);setStatus("saved");}
   return current();
  }catch(error){if(current()){const reason=error instanceof Error?error.message:"";console.warn("[TGM Environment weather save]",reason);setStatus(reason==="quota"||reason==="sceneQuota"?"saveQuota":reason==="zoneQuota"||reason==="zoneConflictOrQuota"?"scopeSaveError":reason==="conflict"?"scopeConflict":reason==="invalidEnvironmentRecord"?"saveInvalidRecord":reason==="invalidDraft"?"saveInvalidDraft":reason==="scope"?"saveScopeLost":"saveSdkError");}
   return false;
  }finally{writeLock.current=false;setBusy(false);}
 };
 // Manual effects, presets and their settings remain local until explicitly published.
 const toggle=(kind:WeatherKind)=>{
  if(writeLock.current||busy||draft.auto)return;
  const next=toggleWeatherEffect(draftRef.current,kind);
  if(!equalCanonical(next,draftRef.current)){setStatus("");setDraft(next);}
 };
 const editSettings=(kind:WeatherKind,settings:Parameters<typeof patchWeatherEffect>[2])=>{
  if(writeLock.current||busy)return;
  setStatus("");setDraft(old=>patchWeatherEffect(old,kind,settings));
 };
 useEnvironmentDraft(gm&&ready&&dirty,busy);
 const zone=zones.zones.find(z=>z.id===scope);
 const selected=editor&&draft.kinds.includes(editor)?editor:null;
 return <section className="core-ws-surface core-ws-section">
  <h2><CloudRain size={16} aria-hidden="true"/>{tr("title")}</h2>
  {gm&&(!ready?<p role="status">{tr("noScene")}</p>:<>
   <label>{tr("scope")}<select value={scope} disabled={busy} onChange={e=>chooseScope(e.target.value)}><option value="">{tr("scopeScene")}</option>{zones.zones.map(z=><option key={z.id} value={z.id}>{z.name}{z.enabled?"":" ("+tr("scopeDisabled")+")"}</option>)}</select></label>
   {zone?<small>{tr(zone.weather==="inherit"?"scopeInherited":"scopeIndependent")}</small>:<div className="core-ws-actions">
    {draft.auto?<button type="button" disabled={busy} onClick={()=>void save(manualWeather(draft))}>{tr("manual")}</button>:<button type="button" disabled={busy||!calendarEnabled} onClick={()=>{if(!dirty||window.confirm(t("environment.ui.discardNavigation")))void save(draft,true);}}><CalendarDays size={14}/>{tr("follow")}</button>}
   </div>}
   {status==="scopeConflict"&&<button type="button" disabled={busy} onClick={()=>{load(global,zones,scope);setEditor(null);setStatus("");}}>{tr("discardScope")}</button>}
   {draft.auto?<small>{tr("autoMetrics")} · {draft.intensity}%{draft.wind===undefined?"":" · "+draft.wind+" km/h"}</small>:<>
    <div className="core-ws-actions"><button type="button" className="env-primary" disabled={busy||!dirty||status==="scopeConflict"} onClick={()=>void save(draft)}><Check size={14}/>{tr("publishDraft")}</button><button type="button" disabled={busy||!dirty} onClick={()=>{load(global,zones,scope);setStatus("");}}><Undo2 size={14}/>{tr("cancelDraft")}</button></div><small role="status">{tr(dirty?"draftPending":"draftPublished")}</small>
    <div className="env-event-heading"><strong>{tr("effectsTitle")}</strong><small role="status">{draft.kinds.length}/{MAX_EFFECTS} · {tr("selectedEffects")}</small></div>
    <SectionTabs<"effects"|"presets"> label={t("environment.weatherPresets.title")} value={catalog} items={[{id:"effects",label:t("environment.weatherPresets.effects")+" ("+WEATHER_KINDS.length+")"},{id:"presets",label:t("environment.weatherPresets.title")+" ("+WEATHER_PRESETS.length+")"}]} onChange={setCatalog}/>
    {catalog==="effects"&&selected&&<div className="env-weather-editor-panel" ref={editorPanel}><EnvironmentWeatherEffectEditor key={scope+"/"+selected} kind={selected} settings={draft.effects?.[selected]} intensity={draft.levels?.[selected]??draft.intensity} disabled={busy} onChange={settings=>editSettings(selected,settings)}/></div>}
    <div style={{display:catalog==="presets"?undefined:"none"}}><EnvironmentWeatherPresets draft={draft} disabled={busy} onChoose={next=>{if(writeLock.current||busy)return;if(dirty&&!window.confirm(t("environment.weatherPresets.replaceDraft")))return;setStatus("");setDraft(next);}}/></div><div style={{display:catalog==="effects"?undefined:"none"}}><EnvironmentWeatherPicker preview={draft} kinds={draft.kinds} disabled={busy} onToggle={toggle} onSettings={kind=>setEditor(old=>old===kind?null:kind)} openSettings={selected}/></div>
    <EnvironmentDisclosure label={tr("options")}>
     <label>{t("environment.weatherAdvanced.style")}<select disabled={busy} value={draft.style??"realistic"} onChange={e=>{setStatus("");setDraft({...draftRef.current,style:e.target.value as WeatherScene["style"]});}}><option value="realistic">{t("environment.weatherAdvanced.realistic")}</option><option value="cartoon">{t("environment.weatherAdvanced.cartoon")}</option></select></label>
     <button type="button" disabled={busy||!calendarEnabled} onClick={()=>{const old=draftRef.current,kinds=calendarWeather(suggested);setStatus("");setDraft({...old,levels:undefined,wind:undefined,direction:undefined,kinds,effects:keepOverrides(old.effects,kinds)});}}>{tr("calendar")}</button>
     {scope&&<button type="button" disabled={busy||zone?.weather==="inherit"} onClick={()=>{if(!dirty||window.confirm(t("environment.ui.discardNavigation")))void save(null);}}>{tr("scopeInherit")}</button>}
     <small>{tr("limit")} {tr("scopeLimit")}</small>
    </EnvironmentDisclosure>
   </>}
   {draft.auto&&<EnvironmentDisclosure label={tr("options")}><small>{tr("autoHint")}</small></EnvironmentDisclosure>}
  </>)}
  {status&&status!=="saved"&&<p role="status">{tr(status)}</p>}
  {dirty&&status&&status!=="scopeConflict"&&status!=="saved"&&<div className="core-ws-actions"><button type="button" disabled={busy} onClick={()=>void save(draft)}>{tr("retrySettings")}</button><button type="button" disabled={busy} onClick={()=>{load(global,zones,scope);setEditor(null);setStatus("");}}>{tr("discardScope")}</button></div>}
  <EnvironmentDisclosure label={t("environment.ui.details")}><p>{tr("help")}</p><p>{tr("experimental")}</p></EnvironmentDisclosure>
 </section>;
}
