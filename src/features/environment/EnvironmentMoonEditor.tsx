import {useEnvironmentDraft} from "./EnvironmentDraftGuard";
import {useEffect,useState} from "react";
import {useI18n} from "../../i18n";
import {MOON_LIGHT_PRESETS,moonPreset} from "./solarPresets";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import type {SolarScene} from "./solarModel";
import type {ClimatePreview} from "./calendarBridge";
import {defaultMoonProfile,parseMoonProfiles,updateMoonProfiles,moonWindowFactor,MAX_MOON_PROFILES,type MoonProfile} from "./moonLightModel";
const clock=(m:number)=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
const minute=(value:string)=>{const [h,m]=value.split(":").map(Number);return h*60+m;};
export function EnvironmentMoonEditor({state,preview,busy,save}:{state:SolarScene;preview:ClimatePreview|null;busy:boolean;save:(change:(old:SolarScene)=>SolarScene|null)=>Promise<void>}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.moon."+key);
 const [selected,setSelected]=useState("");
 const moons=preview?.moons??[],profiles=state.moonProfiles??[],enabled=state.moonProfiles!==undefined;
 const id=moons.some(m=>m.id===selected)?selected:moons[0]?.id??"";
 const exact=profiles.find(p=>p.id===id),source=JSON.stringify(exact??defaultMoonProfile(id)),[draft,setDraft]=useState<MoonProfile>(()=>JSON.parse(source));
 useEffect(()=>{setDraft(JSON.parse(source));},[source]);
 const valid=!!id&&parseMoonProfiles([draft])!==null&&draft.id===id;
 const current=moons.find(m=>m.id===id);
 const time=preview?preview.climate.hour*60+preview.climate.minute:NaN;
 const patch=(change:Partial<MoonProfile>)=>setDraft(old=>({...old,...change}));
 const remove=(id:string)=>void save(old=>{if(old.moonProfiles===undefined)return null;const moonProfiles=updateMoonProfiles(old.moonProfiles,id,null);return moonProfiles?{...old,moonProfiles}:null;});
 const dirty=enabled&&!!id&&JSON.stringify(draft)!==source;
 useEnvironmentDraft(dirty,busy);
 return <EnvironmentDisclosure label={tr("title")}>
  <p>{tr("help")}</p>
  <label><input type="checkbox" checked={enabled} disabled={busy} onChange={e=>{const on=e.target.checked;if(!on&&profiles.length&&!window.confirm(tr("confirmDisable")))return;void save(old=>({...old,moonProfiles:on?old.moonProfiles??[]:undefined}));}}/> {tr("enable")}</label>
  {!state.moons&&<small>{tr("disabled")}</small>}
  {enabled&&<>
   {!preview?.moons?<p>{tr("unavailable")}</p>:!moons.length?<p>{tr("empty")}</p>:<>
    <label>{tr("select")} <select value={id} onChange={e=>{if(!dirty||window.confirm(t("environment.ui.discardNavigation")))setSelected(e.target.value);}}>{moons.map(m=><option key={m.id} value={m.id}>{m.name} — {m.illumination}%</option>)}</select></label>
    {current&&<p>{tr("phaseIllumination")} : {current.illumination}% · {tr("windowFactor")} : {Math.round(moonWindowFactor(draft.window,time)*100)}%</p>}
    <label><input type="checkbox" checked={draft.enabled} onChange={e=>patch({enabled:e.target.checked})}/> {tr("contributes")}</label>
    <label>{tr("preset")} <select value="" onChange={e=>{const p=moonPreset(e.target.value,draft);if(p)setDraft(p);}}><option value="">{tr("choosePreset")}</option>{MOON_LIGHT_PRESETS.map(p=><option key={p.id} value={p.id}>{tr("preset."+p.id)}</option>)}</select></label>
    <label>{tr("intensity")} <input type="range" min={0} max={100} step={5} value={draft.intensity} onChange={e=>patch({intensity:e.target.valueAsNumber})}/> {draft.intensity}%</label>
    <label>{tr("color")} <input type="color" value={draft.color} onChange={e=>patch({color:e.target.value})}/></label>
    <label><input type="checkbox" checked={!!draft.window} onChange={e=>patch({window:e.target.checked?{rise:1080,set:360}:undefined})}/> {tr("schedule")}</label>
    {draft.window&&<>{(["rise","set"] as const).map(key=><label key={key}>{tr(key)} <input type="time" value={clock(draft.window![key])} onChange={e=>{const n=minute(e.target.value);if(Number.isInteger(n)&&n>=0&&n<1440)patch({window:{...draft.window!,[key]:n}});}}/></label>)}</>}
    {!valid&&<p role="status">{tr("invalid")}</p>}
    <div className="core-ws-actions"><button type="button" className="env-primary" disabled={busy||!valid||!exact&&profiles.length>=MAX_MOON_PROFILES} onClick={()=>void save(old=>{if(old.moonProfiles===undefined)return null;const moonProfiles=updateMoonProfiles(old.moonProfiles,id,draft);return moonProfiles?{...old,moonProfiles}:null;})}>{tr("save")}</button><button type="button" disabled={busy||!exact} onClick={()=>remove(id)}>{tr("reset")}</button></div>
   </>}
   <small>{tr("saved")} : {profiles.length}/{MAX_MOON_PROFILES}</small>
   {profiles.filter(p=>!moons.some(m=>m.id===p.id)).map(p=><div key={p.id} className="core-ws-actions"><small>{p.id} — {tr("unavailable")}</small><button type="button" disabled={busy} onClick={()=>remove(p.id)}>{tr("reset")}</button></div>)}
   <small>{tr("note")}</small>
  </>}
 </EnvironmentDisclosure>;
}
