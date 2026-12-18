import {PAUSE_KEY,isPaused} from "./environmentSafetyModel";
import {Sparkles,Play,Square} from "lucide-react";
import {useEnvironmentDraft} from "./EnvironmentDraftGuard";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneMetadata,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {FX_EVENT_KEY,EVENT_KINDS,parseEvent,eventPlayback,eventDuration,eventReserved,MAX_EVENT_SECONDS,MAX_EVENT_STEPS,type EventStep,type EnvironmentEvent} from "./environmentFxModel";
import {ZONE_SCENE_KEY,parseZones,emptyZones,type ZoneScene} from "./zoneModel";
import {EVENT_PRESETS,eventPreset,validateEventSteps} from "./eventPresets";
import {EnvironmentEventLibrary} from "./EnvironmentEventLibrary";
import {EnvironmentEventSchedule} from "./EnvironmentEventSchedule";
import {EVENT_SCHEDULE_KEY,parseEventSchedule,type EventSchedule} from "./eventScheduleModel";
import type {ClimatePreview} from "./calendarBridge";
import {writeEvent} from "./environmentFxService";
export function EnvironmentFxPanel({obr,gm,calendarEnabled,preview}:{obr:ObrReadyState;gm:boolean;calendarEnabled:boolean;preview:ClimatePreview|null}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.fx."+key);
 const [zones,setZones]=useState<ZoneScene>(emptyZones),[event,setEvent]=useState<EnvironmentEvent|null>(null);
 const [paused,setPaused]=useState(false);
 const [config,setConfig]=useState<EventSchedule|null>(null);
 const [zone,setZone]=useState(""),[steps,setSteps]=useState<EventStep[]>([{kind:"mist",duration:15,intensity:60}]);
 const [savedSteps,setSavedSteps]=useState(()=>JSON.stringify(steps)),[savedZone,setSavedZone]=useState("");
 const stepsDirty=JSON.stringify(steps)!==savedSteps,zoneDirty=zone!==savedZone;
 const loadSteps=(next:EventStep[])=>{if(stepsDirty&&!window.confirm(t("environment.ui.discardNavigation")))return false;setSteps(next);setSavedSteps(JSON.stringify(next));return true;};
 const acknowledgeSteps=()=>setSavedSteps(JSON.stringify(steps));
 const acknowledgeEvent=()=>{acknowledgeSteps();setSavedZone(zone);};
 const validSteps=validateEventSteps(steps),total=steps.reduce((n,s)=>n+(Number.isFinite(s.duration)?s.duration:0),0);
 const patchStep=(i:number,change:Partial<EventStep>)=>setSteps(old=>old.map((s,j)=>i===j?{...s,...change}:s));
 const moveStep=(i:number,delta:number)=>setSteps(old=>{const j=i+delta;if(j<0||j>=old.length)return old;const next=[...old];[next[i],next[j]]=[next[j],next[i]];return next;});
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),[now,setNow]=useState(Date.now);
 useEnvironmentDraft(gm&&(stepsDirty||zoneDirty),gm&&busy);
 const epoch=useRef(0),role=useRef(gm);role.current=gm;
 const sceneEpoch=epoch.current,roomId=obr.isAvailable&&obr.isReady?OBR.room.id:"",scopeCurrent=()=>role.current&&epoch.current===sceneEpoch&&roomId===OBR.room.id;
 useEffect(()=>{
  if(!event)return;setNow(Date.now());const end=event.start+eventDuration(event)*1000;
  if(end<=Date.now()||event.start>Date.now()+5000)return;
  const tick=setInterval(()=>{const n=Date.now();setNow(n);if(n>=end)clearInterval(tick);},250);
  return()=>clearInterval(tick);
 },[event]);
 useEffect(()=>{
  if(!obr.isAvailable||!obr.isReady)return;
  let live=true,rev=0;
  const refresh=async()=>{
   const request=++rev,scene=epoch.current,room=OBR.room.id,current=()=>live&&request===rev&&scene===epoch.current&&room===OBR.room.id;
   try{const ok=await OBR.scene.isReady();if(!current())return;setReady(ok);if(!ok)return;
    const meta=await OBR.scene.getMetadata();if(!current())return;setEvent(parseEvent(meta[FX_EVENT_KEY]));setPaused(isPaused(meta));setConfig(gm?parseEventSchedule(meta[EVENT_SCHEDULE_KEY]):null);setZones(parseZones(meta[ZONE_SCENE_KEY]));setNow(Date.now());
   }catch{if(current())setStatus("error");}
  };
  const offReady=subscribeSceneReady(()=>{epoch.current++;setReady(false);setPaused(false);setEvent(null);setConfig(null);setZones(emptyZones());setZone("");setSavedZone("");setStatus("");void refresh();});
  let seen="";
  const offMeta=subscribeSceneMetadata(meta=>{const next=JSON.stringify([meta[FX_EVENT_KEY]??null,meta[ZONE_SCENE_KEY]??null,meta[EVENT_SCHEDULE_KEY]??null,meta[PAUSE_KEY]??null]);if(next!==seen){seen=next;void refresh();}});
  void refresh();return()=>{live=false;epoch.current++;offReady();offMeta();};
 },[obr.isAvailable,obr.isReady,gm]);
 const send=async(stop=false)=>{
  if(!gm||busy||!ready)return;const generation=epoch.current,room=OBR.room.id,current=()=>role.current&&epoch.current===generation&&OBR.room.id===room;
  if(!stop&&(!validSteps||paused))return;
  if(!stop&&eventReserved(event,Date.now())&&!window.confirm(tr("replaceEvent")))return;
  const value=stop?null:parseEvent({v:1,id:crypto.randomUUID(),origin:"manual",...validSteps![0],start:Date.now(),...(zone?{zoneId:zone}:{}),...(validSteps!.length>1?{steps:validSteps!.slice(1)}:{})});
  if(!stop&&!value){setStatus("error");return;}
  setBusy(true);setStatus("");
  try{const ok=await writeEvent(value,event,current);if(current()){setStatus(ok?"saved":"error");if(ok){if(!stop)acknowledgeEvent();setEvent(value);setNow(Date.now());}}}
  catch{if(current())setStatus("error");}finally{setBusy(false);}
 };
 const phase=eventPlayback(event,now),reserved=eventReserved(event,now),activeZones=zones.zones.filter(z=>z.enabled),zoneMissing=!!event?.zoneId&&!activeZones.some(z=>z.id===event.zoneId);
 return <section className="core-ws-surface core-ws-section">
  <h2><Sparkles size={16} aria-hidden="true"/>{t("environment.ui.events")}</h2>
  {!ready?<p>{t("environment.render.noScene")}</p>:<>
   <p role="status">{event&&phase.active?<><strong>{tr(phase.event!.kind)}</strong> · {tr("step")} {phase.index+1}/{phase.count} · {tr("remaining")} : {Math.ceil(phase.remaining)} s {zoneMissing&&<small>{tr("disabledZone")}</small>}</>:reserved?tr("starting"):tr("inactive")}</p>
   {reserved&&<small>{tr("origin")} : {tr("origin."+(event?.origin??"unknown"))}</small>}
   {paused&&<p role="status">{tr("pausedEvents")}</p>}
   {gm&&<>
    <label>{tr("eventPreset")} <select value="" disabled={busy} onChange={e=>{const p=eventPreset(e.target.value);if(p)loadSteps(p);}}><option value="">{tr("chooseEventPreset")}</option>{EVENT_PRESETS.map(p=><option key={p.id} value={p.id}>{tr("eventPreset."+p.id)}</option>)}</select></label>
    <label>{tr("scope")} <select disabled={busy} value={zone} onChange={e=>setZone(e.target.value)}><option value="">{tr("scene")}</option>{activeZones.map(z=><option key={z.id} value={z.id}>{z.name}</option>)}{zone&&!activeZones.some(z=>z.id===zone)&&<option value={zone} disabled>{tr("disabledZone")}</option>}</select></label>
    <div className="env-event-timeline" aria-label={tr("totalDuration")}>
     {steps.map((step,i)=><div key={i} style={{flex:Math.max(1,Number.isFinite(step.duration)?step.duration:1)}} data-kind={step.kind}><strong>{i+1}</strong><span>{tr(step.kind)}</span><small>{Number.isFinite(step.duration)?step.duration:"—"} s</small></div>)}
    </div>
    {steps.map((s,i)=><div className="env-item" key={i}>
     <strong>{tr("step")} {i+1}</strong>
     <label>{tr("event")} <select disabled={busy} value={s.kind} onChange={e=>patchStep(i,{kind:e.target.value as EventStep["kind"]})}>{EVENT_KINDS.map(k=><option key={k} value={k}>{tr(k)}</option>)}</select></label>
     <label>{tr("duration")} <input disabled={busy} type="number" min={3} max={60} step={1} value={Number.isFinite(s.duration)?s.duration:""} onChange={e=>{const duration=e.target.valueAsNumber;patchStep(i,{duration,...(s.fadeMs!==undefined&&Number.isFinite(duration)?{fadeMs:Math.min(s.fadeMs,Math.max(500,duration*500))}:{})});}}/></label>
     <label>{tr("intensity")} <input disabled={busy} type="range" min={0} max={100} value={s.intensity} onChange={e=>patchStep(i,{intensity:e.target.valueAsNumber})}/> {s.intensity}%</label>
     <label><input disabled={busy} type="checkbox" checked={s.fadeMs!==undefined} onChange={e=>patchStep(i,{fadeMs:e.target.checked?1000:undefined})}/> {tr("customFade")}</label>
     {s.fadeMs!==undefined&&<label>{tr("fadeSeconds")} <input disabled={busy} type="number" min={.5} max={Math.min(5,Math.max(.5,s.duration/2))} step={.5} value={Number.isFinite(s.fadeMs)?s.fadeMs/1000:""} onChange={e=>patchStep(i,{fadeMs:Math.round(e.target.valueAsNumber*1000)})}/></label>}
     {steps.length>1&&<div className="core-ws-actions"><button type="button" disabled={busy||i===0} onClick={()=>moveStep(i,-1)}>{tr("moveEarlier")}</button><button type="button" disabled={busy||i===steps.length-1} onClick={()=>moveStep(i,1)}>{tr("moveLater")}</button><button type="button" disabled={busy} onClick={()=>setSteps(old=>old.filter((_,j)=>j!==i))}>{tr("removeStep")}</button></div>}
    </div>)}
    <button type="button" disabled={busy||steps.length>=MAX_EVENT_STEPS||total+3>MAX_EVENT_SECONDS} onClick={()=>setSteps(old=>[...old,{kind:"mist",duration:Math.min(15,MAX_EVENT_SECONDS-total),intensity:60}])}>{tr("addStep")}</button>
    <small>{tr("totalDuration")} : {total}/{MAX_EVENT_SECONDS} s · {steps.length}/{MAX_EVENT_STEPS}</small>
    {!validSteps&&<p role="status">{tr("invalidSequence")}</p>}
    <small>{tr("sequenceHelp")}</small>
    <div className="core-ws-actions"><button type="button" className="env-primary" disabled={busy||paused||!validSteps||!!zone&&!activeZones.some(z=>z.id===zone)} onClick={()=>void send()}><Play size={14}/>{tr("launch")}</button><button type="button" disabled={busy||!reserved} onClick={()=>void send(true)}><Square size={14}/>{tr("stop")}</button></div>
    {roomId&&<EnvironmentEventLibrary key={roomId} room={roomId} steps={steps} busy={busy} onLoad={loadSteps} onSaved={acknowledgeSteps}/>}
    <EnvironmentEventSchedule key={sceneEpoch} config={config} preview={preview} calendarEnabled={calendarEnabled} zone={zone} zones={zones.zones} steps={steps} paused={paused} reserved={reserved} busy={busy} current={scopeCurrent} onAdded={acknowledgeEvent}/>

   </>}
  </>}
  {status&&<p role="status">{tr(status)}</p>}<EnvironmentDisclosure label={t("environment.ui.details")}><p>{tr("note")}</p></EnvironmentDisclosure>
 </section>;
}
