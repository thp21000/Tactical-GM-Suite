import {useEnvironmentDraft} from "./EnvironmentDraftGuard";
import {Sun,Check,Moon,Sunrise,Sunset} from "lucide-react";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {useEffect,useMemo,useRef,useState} from "react";
import {solarDailyPreview} from "./solarPreviewModel";
import {solarAtmosphereSwatch} from "./solarAtmosphereModel";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneMetadata,subscribeSceneReady} from "../../core/obr/sdkEvents";
import type {ClimatePreview} from "./calendarBridge";
import {SOLAR_SCENE_KEY,emptySolar,parseSolar,deriveSolar,solarHours,updateSolarHours,solarSceneType,setSolarSceneType,type SolarSceneType,type SolarScene} from "./solarModel";
import {EnvironmentColorGradeEditor} from "./EnvironmentColorGradeEditor";
import {defaultColorGrade,parseColorGrade,type ColorGrade} from "./colorGradeModel";
import {EnvironmentSolarChart} from "./EnvironmentSolarChart";
import {EnvironmentMoonEditor} from "./EnvironmentMoonEditor";
import {EnvironmentSolarCycleEditor} from "./EnvironmentSolarCycleEditor";
import {writeSolar} from "./solarSceneService";
import {CLOCK_RATES,MAX_CLOCK_RATE,isClockRate,type ClockRate} from "../calendar/vendor/calendar/autoClockModel";
import {calendarPhaseMinute,nextPhaseDelta,type CalendarPhase} from "./calendarPhaseModel";
import {advanceStoredCalendar} from "../calendar/calendarTimeService";
const clock=(minute:number)=>String(Math.floor(minute/60)).padStart(2,"0")+":"+String(minute%60).padStart(2,"0");
export function EnvironmentSolarPanel({obr,gm,calendarEnabled,preview}:{obr:ObrReadyState;gm:boolean;calendarEnabled:boolean;preview:ClimatePreview|null}){
 const {t}=useI18n();
 const [state,setState]=useState<SolarScene>(emptySolar);
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
 const [customOpen,setCustomOpen]=useState(false),[customRate,setCustomRate]=useState("10");
 const savedRate=state.mode==="auto"?state.clockRate??0:0;
 const isPreset=(CLOCK_RATES as readonly number[]).includes(savedRate);
 useEffect(()=>{if(!isPreset)setCustomRate(String(savedRate));},[savedRate,isPreset]);
 const [rise,setRise]=useState(6),[fall,setFall]=useState(18),[defaultProfile,setDefaultProfile]=useState(false);
 const [colorDraft,setColorDraft]=useState<ColorGrade>(defaultColorGrade),[colorOn,setColorOn]=useState(false);
 const colorKey=JSON.stringify(state.colorGrade??null);
 useEffect(()=>{const g=parseColorGrade(JSON.parse(colorKey));setColorOn(!!g);setColorDraft(g??defaultColorGrade());},[colorKey]);
 const generation=useRef(0),autoAttempt=useRef(-1);
 useEffect(()=>{
  if(!obr.isAvailable||!obr.isReady)return;
  let active=true,revision=0;
  const refresh=async()=>{
   const ticket=++revision,scene=generation.current;
   try{
    const ok=await OBR.scene.isReady();if(!active||ticket!==revision||scene!==generation.current)return;
    if(!ok){setReady(false);return;}
    const meta=await OBR.scene.getMetadata();if(active&&ticket===revision&&scene===generation.current){const next=parseSolar(meta[SOLAR_SCENE_KEY]);setState(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);setReady(true);}
   }catch{if(active)setStatus("error");}
  };
  const stopReady=subscribeSceneReady(()=>{generation.current++;setReady(false);setCustomOpen(false);setCustomRate("10");setState(emptySolar());setStatus("");void refresh();});
  const stopMeta=subscribeSceneMetadata(()=>void refresh());
  void refresh();return()=>{active=false;generation.current++;stopReady();stopMeta();};
 },[obr.isAvailable,obr.isReady]);
 const id=defaultProfile?"*":preview?.climate.seasonId??"*";
 const hours=solarHours(state,id==="*"?undefined:id);
 useEffect(()=>{setRise(hours.sunrise);setFall(hours.sunset);},[id,hours.sunrise,hours.sunset]);

 const save=async(change:(old:SolarScene)=>SolarScene|null)=>{
  if(!gm||!ready||busy)return;
  const scene=generation.current,room=OBR.room.id,current=()=>scene===generation.current&&room===OBR.room.id;
  setBusy(true);setStatus("");
  try{
   const next=await writeSolar(current,change);
   if(current()){if(next){setState(next);setStatus("saved");}else setStatus("error");}
  }catch{if(current())setStatus("error");}finally{setBusy(false);}
 };
 const useCalendar=async(rate?:ClockRate,phase?:CalendarPhase)=>{
  if(!calendarEnabled||!preview||!gm||!ready||busy)return;
  const scene=generation.current,room=OBR.room.id,current=()=>scene===generation.current&&room===OBR.room.id;
  setBusy(true);setStatus("");
  try{
   if(await OBR.player.getRole()!=="GM"||!current())throw Error("scope");
   const owner=await OBR.player.getId();if(!current())return;
   const linked=await writeSolar(current,old=>{
    const next:SolarScene={...old,mode:"auto",owner,clockRate:rate===undefined?(old.mode==="auto"&&old.owner===owner?old.clockRate:undefined):rate||undefined,minute:preview.climate.hour*60+preview.climate.minute};
    return {...next,grade:deriveSolar(next,preview.climate)};
   });
   if(!linked||!current())throw Error("link");
   setState(linked);
   if(phase){
    const target=calendarPhaseMinute(linked,preview.climate,phase);
    if(target===null||!await advanceStoredCalendar(room,current,project=>nextPhaseDelta(project.currentTime.hour*60+project.currentTime.minute,target)))throw Error("calendarTime");
   }
   if(current())setStatus("saved");
  }catch(error){if(current()){console.warn("[TGM solar calendar]",error);setStatus("calendarLinkError");}}finally{setBusy(false);}
 };
 // Opening this view links legacy manual/off scenes once. Do not steal a
 // valid auto scene from another GM without an explicit action.
 useEffect(()=>{
  if(!gm||!ready||busy||!calendarEnabled||!preview||state.mode==="auto"||autoAttempt.current===generation.current)return;
  autoAttempt.current=generation.current;void useCalendar();
 },[gm,ready,busy,calendarEnabled,preview,state.mode]);
 const profile=()=>{if(!updateSolarHours(state,id,{sunrise:rise,sunset:fall})){setStatus("invalid");return;}void save(old=>updateSolarHours(old,id,{sunrise:rise,sunset:fall}));};
 useEnvironmentDraft(gm&&ready&&(rise!==hours.sunrise||fall!==hours.sunset||JSON.stringify(colorOn?parseColorGrade(colorDraft)??colorDraft:null)!==colorKey),busy);
 const sceneType=solarSceneType(state);
 const grade=preview?deriveSolar({...state,mode:"auto"},preview.climate):state.mode==="manual"?deriveSolar(state):state.grade??null;
 const calendarMinute=preview?preview.climate.hour*60+preview.climate.minute:null;
 const shownMinute=calendarMinute;
 const atmosphereTrack=useMemo(()=>{
  if(!preview?.climate)return undefined;
  const samples=solarDailyPreview({...state,mode:"auto"},preview.climate);
  return samples?"linear-gradient(90deg, "+samples.filter((_,i)=>i%2===0).map(s=>solarAtmosphereSwatch(s)+" "+(s.minute/1440*100).toFixed(2)+"%").join(",")+")":undefined;
 },[state,preview?.climate]);
 const canSet=gm&&ready&&!busy&&calendarEnabled&&preview!==null;
 return <section className="core-ws-surface core-ws-section">
  <h2><Sun size={16} aria-hidden="true"/>{t("environment.solar.title")}</h2>
  {!ready?<p role="status">{t("environment.render.noScene")}</p>:<>
   <p>{t("environment.solar.calendarOnly")}</p>
   {grade&&<p>{t(grade.phase==="indoor"&&sceneType==="inside"?"environment.solar.sceneType.inside":"environment.phase."+grade.phase)} · {t("environment.solar.brightness")} : {Math.round(grade.brightness*100)}% · {t("environment.solar.moonlight")} : {Math.round(grade.moon)}%{grade.rulesLight&&<> · {t("vision.ui.resolvedAmbient")} : {t("environment.light."+grade.rulesLight)}</>}</p>}
   {gm&&<>
    <div className="env-item">
     <label>{t("environment.solar.sceneType.title")}<select value={sceneType} disabled={busy} onChange={event=>{const type=event.target.value as SolarSceneType;void save(old=>setSolarSceneType(old,type,preview?.climate));}}>
      {(["auto","outside","inside","underground"] as const).map(type=><option key={type} value={type}>{t("environment.solar.sceneType."+type)}</option>)}
     </select></label>
     <small>{t("environment.solar.sceneType.help")}</small>
     {sceneType==="auto"&&preview&&<small>{t("environment.solar.sceneType.biome")} : {preview.biome}</small>}
     <small>{t("environment.solar.sceneType.help."+sceneType)}</small>
    </div>
    <div className="env-day-control">
     <div className="env-day-clock"><strong>{shownMinute===null?"—":clock(shownMinute)}</strong><small>{t("environment.ui.calendarTimeLive")}</small></div>
     <div className="env-day-track" style={atmosphereTrack?{background:atmosphereTrack}:undefined} title={t("environment.solar.atmospherePreview")}>{shownMinute!==null&&<i className="env-calendar-marker" style={{left:(shownMinute/1439*100)+"%"}}/>}</div>
     {grade&&<small style={{display:"flex",alignItems:"center",gap:6}}><i aria-hidden="true" style={{width:22,height:12,borderRadius:3,background:solarAtmosphereSwatch(grade),border:"1px solid currentColor"}}/>{t("environment.solar.atmospherePreview")}</small>}
     <div className="env-day-presets">{([["dawn",Sunrise],["day",Sun],["dusk",Sunset],["night",Moon]] as const).map(([phase,Icon])=><button type="button" key={phase} disabled={!canSet||!preview||calendarPhaseMinute(state,preview.climate,phase)===null} aria-pressed={grade?.phase===phase} onClick={()=>void useCalendar(undefined,phase)}><Icon size={18}/><span>{t("environment.phase."+phase)}</span></button>)}</div>
     <small>{t("environment.solar.phaseForward")}</small>
    </div>
    <label>{t("environment.solar.clockRate")}<select disabled={!canSet||!navigator.locks} value={customOpen||!isPreset?"custom":String(savedRate)} onChange={event=>{if(event.target.value==="custom"){setCustomOpen(true);setCustomRate(String(savedRate||10));return;}const rate=Number(event.target.value);if(isClockRate(rate)){setCustomOpen(false);void useCalendar(rate);}}}>{CLOCK_RATES.map(rate=><option key={rate} value={rate}>{t("environment.solar.clockRate."+rate)}</option>)}<option value="custom">{t("environment.solar.clockCustom")}</option></select></label>
    {(customOpen||!isPreset)&&<div className="env-item"><label>{t("environment.solar.clockCustomRate")}<input type="number" min={1} max={MAX_CLOCK_RATE} step={0.01} value={customRate} disabled={!canSet||!navigator.locks} onChange={event=>setCustomRate(event.target.value)}/></label><button type="button" disabled={!canSet||!navigator.locks||Number(customRate)<1||!isClockRate(Number(customRate))} onClick={()=>{const rate=Number(customRate);if(rate>=1&&isClockRate(rate))void useCalendar(rate);}}>{t("environment.solar.clockApply")}</button></div>}
    <small>{savedRate===0?t("environment.solar.clockStopped"):t("environment.solar.clockDayDuration")+" : "+new Intl.NumberFormat(undefined,{maximumFractionDigits:2}).format(1440/savedRate)+" "+t("environment.solar.clockRealMinutes")+" · ×"+new Intl.NumberFormat(undefined,{maximumFractionDigits:2}).format(savedRate)}</small>
    {!navigator.locks&&<small>{t("environment.solar.clockUnavailable")}</small>}
    {(!calendarEnabled||!preview)&&<small>{t("environment.solar.calendarMissing")}</small>}
    {state.mode!=="auto"&&canSet&&<button type="button" disabled={busy} onClick={()=>void useCalendar()}>{t("environment.solar.retryLink")}</button>}
    <EnvironmentDisclosure label={t("environment.render.options")}>
    <small>{t("environment.solar.clockHelp")}</small>
    <EnvironmentDisclosure label={t("environment.ui.solarAdvanced")}>
    {(["moons","weather"] as const).map(key=><label key={key}><input type="checkbox" checked={state[key]} disabled={busy} onChange={event=>{const checked=event.target.checked;void save(old=>({...old,[key]:checked}));}}/> {t("environment.solar."+key)}</label>)}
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
     {colorOn&&<EnvironmentColorGradeEditor grade={colorDraft} scope="global" onChange={setColorDraft} disabled={busy}/>}
     <button type="button" className="env-primary" disabled={busy} onClick={()=>{const g=colorOn?parseColorGrade(colorDraft):undefined;if(colorOn&&!g){setStatus("invalid");return;}void save(old=>JSON.stringify(old.colorGrade??null)===colorKey?{...old,colorGrade:g??undefined}:null);}}><Check size={14}/>{t("environment.grade.apply")}</button>
     <small>{t("environment.grade.protected")}</small>
    </EnvironmentDisclosure>
    </EnvironmentDisclosure>
    {state.mode==="auto"&&!calendarEnabled&&<p>{t("environment.solar.retain")}</p>}
   </>}
  </>}
  {status&&<p role="status">{t(status==="invalid"?"environment.solar.invalid":status==="calendarLinkError"?"environment.solar.calendarLinkError":"environment.render."+status)}</p>}
  <EnvironmentDisclosure label={t("environment.ui.details")}><p>{t("environment.solar.help")}</p><p>{t("environment.solar.note")}</p></EnvironmentDisclosure>
 </section>;
}
