import {Sun,Check,CalendarDays,Moon,Sunrise,Sunset} from "lucide-react";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneMetadata,subscribeSceneReady} from "../../core/obr/sdkEvents";
import type {ClimatePreview} from "./calendarBridge";
import {SOLAR_SCENE_KEY,emptySolar,parseSolar,deriveSolar,solarHours,updateSolarHours,type SolarScene} from "./solarModel";
import {COLOR_GRADE_PRESETS,defaultColorGrade,parseColorGrade,type ColorGrade} from "./colorGradeModel";
import {EnvironmentSolarChart} from "./EnvironmentSolarChart";
import {EnvironmentMoonEditor} from "./EnvironmentMoonEditor";
import {EnvironmentSolarCycleEditor} from "./EnvironmentSolarCycleEditor";
import {writeSolar} from "./solarSceneService";
const clock=(minute:number)=>String(Math.floor(minute/60)).padStart(2,"0")+":"+String(minute%60).padStart(2,"0");
export function EnvironmentSolarPanel({obr,gm,calendarEnabled,preview}:{obr:ObrReadyState;gm:boolean;calendarEnabled:boolean;preview:ClimatePreview|null}){
 const {t}=useI18n();
 const [state,setState]=useState<SolarScene>(emptySolar);
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
 const [minute,setMinute]=useState(720),[rise,setRise]=useState(6),[fall,setFall]=useState(18),[defaultProfile,setDefaultProfile]=useState(false);
 const [colorDraft,setColorDraft]=useState<ColorGrade>(defaultColorGrade),[colorOn,setColorOn]=useState(false);
 const colorKey=JSON.stringify(state.colorGrade??null);
 useEffect(()=>{const g=parseColorGrade(JSON.parse(colorKey));setColorOn(!!g);setColorDraft(g??defaultColorGrade());},[colorKey]);
 const generation=useRef(0);
 useEffect(()=>{
  if(!obr.isAvailable||!obr.isReady)return;
  let active=true,revision=0;
  const refresh=async()=>{
   const ticket=++revision,scene=generation.current;
   try{
    const ok=await OBR.scene.isReady();if(!active||ticket!==revision||scene!==generation.current)return;
    setReady(ok);if(!ok)return;
    const meta=await OBR.scene.getMetadata();if(active&&ticket===revision&&scene===generation.current){const next=parseSolar(meta[SOLAR_SCENE_KEY]);setState(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);}
   }catch{if(active)setStatus("error");}
  };
  const stopReady=subscribeSceneReady(()=>{generation.current++;setReady(false);setState(emptySolar());setStatus("");void refresh();});
  const stopMeta=subscribeSceneMetadata(()=>void refresh());
  void refresh();return()=>{active=false;generation.current++;stopReady();stopMeta();};
 },[obr.isAvailable,obr.isReady]);
 const id=defaultProfile?"*":preview?.climate.seasonId??"*";
 const hours=solarHours(state,id==="*"?undefined:id);
 useEffect(()=>{setRise(hours.sunrise);setFall(hours.sunset);},[id,hours.sunrise,hours.sunset]);
 useEffect(()=>{setMinute(state.minute);},[state.minute]);
 const save=async(change:(old:SolarScene)=>SolarScene|null)=>{
  if(!gm||!ready||busy)return;
  const scene=generation.current,room=OBR.room.id,current=()=>scene===generation.current&&room===OBR.room.id;
  setBusy(true);setStatus("");
  try{
   const next=await writeSolar(current,change);
   if(current()){if(next){setState(next);setStatus("saved");}else setStatus("error");}
  }catch{if(current())setStatus("error");}finally{setBusy(false);}
 };
 const follow=async()=>{
  if(!calendarEnabled||!gm||!ready||busy)return;
  const scene=generation.current,room=OBR.room.id;
  try{
   const owner=await OBR.player.getId();
   if(scene!==generation.current||room!==OBR.room.id)return;
   await save(old=>({...old,mode:"auto",owner}));
  }catch{setStatus("error");}
 };
 const manual=()=>void save(old=>{const {owner,grade,...rest}=old;return {...rest,mode:"manual",minute};});
 const off=()=>void save(old=>{const {owner,grade,...rest}=old;return {...rest,mode:"off"};});
 const profile=()=>{if(!updateSolarHours(state,id,{sunrise:rise,sunset:fall})){setStatus("invalid");return;}void save(old=>updateSolarHours(old,id,{sunrise:rise,sunset:fall}));};
 const grade=state.mode==="off"?null:state.mode==="manual"?deriveSolar(state):state.grade??null;
 return <section className="core-ws-surface core-ws-section">
  <h2><Sun size={16} aria-hidden="true"/>{t("environment.solar.title")}</h2>
  {!ready?<p role="status">{t("environment.render.noScene")}</p>:<>
   <p>{t("environment.solar.active")} : {t("environment.solar."+(state.mode==="auto"?"automatic":state.mode))}</p>
   {grade&&<p>{t("environment.phase."+grade.phase)} · {t("environment.solar.brightness")} : {Math.round(grade.brightness*100)}% · {t("environment.solar.moonlight")} : {Math.round(grade.moon)}%</p>}
   {gm&&<>
    <div className="core-ws-actions">
     <button type="button" disabled={busy} onClick={off}>{t("environment.solar.off")}</button>
     <button type="button" className="env-primary" disabled={busy||!calendarEnabled} onClick={()=>void follow()}><CalendarDays size={14}/>{t("environment.solar.auto")}</button>
    </div>
    <div className="env-day-control">
     <div className="env-day-clock"><strong>{clock(minute)}</strong><small>{t("environment.ui.timeDraft")}</small></div>
     <div className="env-day-track"><i style={{left:(minute/1439*100)+"%"}}/></div>
     <input aria-label={t("environment.solar.hour")} type="range" min={0} max={1439} step={1} value={minute} disabled={busy} onChange={e=>setMinute(e.target.valueAsNumber)}/>
     <div className="env-day-presets">{([["dawn",360,Sunrise],["day",720,Sun],["dusk",1080,Sunset],["night",0,Moon]] as const).map(([phase,value,Icon])=><button type="button" key={phase} disabled={busy} aria-pressed={minute===value} onClick={()=>setMinute(value)}><Icon size={18}/><span>{t("environment.phase."+phase)}</span></button>)}</div>
    </div>
    <label>{t("environment.solar.hour")} <input type="time" value={clock(minute)} onChange={event=>{const [h,m]=event.target.value.split(":").map(Number);if(Number.isFinite(h)&&Number.isFinite(m))setMinute(h*60+m);}}/></label>
    <button type="button" className="env-primary" disabled={busy} onClick={manual}><Check size={14}/>{t("environment.solar.manual")}</button>
    <EnvironmentDisclosure label={t("environment.ui.solarAdvanced")}>
    {(["moons","weather","indoor"] as const).map(key=><label key={key}><input type="checkbox" checked={state[key]} disabled={busy} onChange={event=>{const checked=event.target.checked;void save(old=>({...old,[key]:checked}));}}/> {t("environment.solar."+key)}</label>)}
    <label>{t("environment.solar.season")} <select value={defaultProfile?"default":"season"} onChange={event=>setDefaultProfile(event.target.value==="default")}><option value="season">{preview?.season??t("environment.solar.default")}</option><option value="default">{t("environment.solar.default")}</option></select></label>
    <label>{t("environment.solar.sunrise")} <input type="number" min={1} max={11} step={.5} value={Number.isFinite(rise)?rise:""} onChange={event=>setRise(event.target.valueAsNumber)}/></label>
    <label>{t("environment.solar.sunset")} <input type="number" min={13} max={23} step={.5} value={Number.isFinite(fall)?fall:""} onChange={event=>setFall(event.target.valueAsNumber)}/></label>
    <div className="core-ws-actions"><button type="button" disabled={busy} onClick={profile}>{t("environment.solar.saveProfile")}</button><button type="button" disabled={busy} onClick={()=>void save(old=>updateSolarHours(old,id,null))}>{t("environment.solar.resetProfile")}</button></div>
    <small>{t("environment.solar.limit")}</small>
    </EnvironmentDisclosure>
    <EnvironmentDisclosure label={t("environment.cycle.previewTitle")}><EnvironmentSolarChart state={state} climate={preview?.climate} label={t("environment.cycle.savedPreview")}/></EnvironmentDisclosure>
    <EnvironmentDisclosure label={t("environment.ui.celestialAdvanced")}><EnvironmentSolarCycleEditor state={state} preview={preview} busy={busy} save={save}/><EnvironmentMoonEditor state={state} preview={preview} busy={busy} save={save}/></EnvironmentDisclosure>
    <EnvironmentDisclosure label={t("environment.grade.title")}>
     <p>{t("environment.grade.help")}</p>
     <label><input type="checkbox" checked={colorOn} onChange={e=>setColorOn(e.target.checked)}/> {t("environment.grade.enable")}</label>
     {colorOn&&<>
      <label>{t("environment.grade.preset")}<select value="" onChange={e=>{const p=COLOR_GRADE_PRESETS.find(x=>x.id===e.target.value);if(p)setColorDraft({...p.grade});}}><option value="">{t("environment.grade.choose")}</option>{COLOR_GRADE_PRESETS.map(p=><option key={p.id} value={p.id}>{t("environment.grade.preset."+p.id)}</option>)}</select></label>
      {(["brightness","contrast","saturation","strength"] as const).map(key=><label key={key}>{t("environment.grade."+key)} <input type="range" min={0} max={key==="brightness"?150:key==="strength"?100:200} step={5} value={colorDraft[key]} onChange={e=>setColorDraft(old=>({...old,[key]:e.target.valueAsNumber}))}/> {colorDraft[key]}%</label>)}
      {(["hue","grain"] as const).map(key=><label key={key}>{t("environment.grade."+key)} <input type="range" min={key==="hue"?-180:0} max={key==="hue"?180:25} step={5} value={colorDraft[key]??0} onChange={e=>setColorDraft(old=>({...old,[key]:e.target.valueAsNumber}))}/> {colorDraft[key]??0}{key==="hue"?"°":"%"}</label>)}
      <EnvironmentDisclosure label={t("environment.grade.advancedFilters")}>
       {(["gamma","sepia","posterize"] as const).map(key=><label key={key}>{t("environment.grade."+key)} <input type="range" min={key==="gamma"?50:0} max={key==="gamma"?200:100} step={5} value={colorDraft[key]??(key==="gamma"?100:0)} onChange={e=>setColorDraft(old=>({...old,[key]:e.target.valueAsNumber}))}/> {colorDraft[key]??(key==="gamma"?100:0)}%</label>)}
       <small>{t("environment.grade.advancedHelp")}</small>
      </EnvironmentDisclosure>
      <label>{t("environment.grade.vignette")} <input type="range" min={0} max={60} step={5} value={colorDraft.vignette??0} onChange={e=>setColorDraft(old=>({...old,vignette:e.target.valueAsNumber}))}/> {colorDraft.vignette??0}%</label>
     <label>{t("environment.grade.transition")} <input type="range" min={0} max={2000} step={200} value={colorDraft.transitionMs??1200} onChange={e=>setColorDraft(old=>({...old,transitionMs:e.target.valueAsNumber}))}/> {((colorDraft.transitionMs??1200)/1000).toFixed(1)} s</label>
     <label>{t("environment.grade.tint")} <input type="color" value={colorDraft.tint} onChange={e=>setColorDraft(old=>({...old,tint:e.target.value}))}/></label>
     </>}
     <button type="button" className="env-primary" disabled={busy} onClick={()=>void save(old=>({...old,colorGrade:colorOn?parseColorGrade(colorDraft)??undefined:undefined}))}><Check size={14}/>{t("environment.grade.apply")}</button>
     <small>{t("environment.grade.protected")}</small>
    </EnvironmentDisclosure>
    {state.mode==="auto"&&!calendarEnabled&&<p>{t("environment.solar.retain")}</p>}
   </>}
  </>}
  {status&&<p role="status">{t(status==="invalid"?"environment.solar.invalid":"environment.render."+status)}</p>}
  <EnvironmentDisclosure label={t("environment.ui.details")}><p>{t("environment.solar.help")}</p><p>{t("environment.solar.note")}</p></EnvironmentDisclosure>
 </section>;
}
