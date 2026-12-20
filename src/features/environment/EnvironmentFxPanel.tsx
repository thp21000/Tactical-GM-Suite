import {EnvironmentCatalogToolbar} from "./EnvironmentCatalogToolbar";
import {catalogMatches} from "./environmentCatalogSearch";
import {EnvironmentPreviewArt} from "./EnvironmentPreviewArt";
import {PAUSE_KEY,isPaused} from "./environmentSafetyModel";
import {Sparkles,Play,Square,Zap,Wind,Flame,CloudFog,Plus,ArrowLeft,ArrowRight,Trash2,Check,Layers,Settings,CloudLightning,Ghost,CloudRain,Snowflake,Cloud,Leaf} from "lucide-react";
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
const EVENT_ICONS={lightning:Zap,gust:Wind,magic:Sparkles,ash:Flame,mist:CloudFog,rain:CloudRain,frost:Snowflake,sparks:Sparkles,smoke:Cloud,sand:Wind,leaves:Leaf} as const;
const PRESET_ICONS:Record<string,typeof Zap>={stormFront:CloudLightning,arcaneRitual:Sparkles,volcanicAsh:Flame,spectralArrival:Ghost,sandGust:Wind,quietMist:CloudFog};
export function EnvironmentFxPanel({obr,gm,calendarEnabled,preview}:{obr:ObrReadyState;gm:boolean;calendarEnabled:boolean;preview:ClimatePreview|null}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.fx."+key);
 const [zones,setZones]=useState<ZoneScene>(emptyZones),[event,setEvent]=useState<EnvironmentEvent|null>(null);
 const [paused,setPaused]=useState(false);
 const [query,setQuery]=useState(""),[kindFilter,setKindFilter]=useState("");
 const filteredPresets=EVENT_PRESETS.filter(p=>(!kindFilter||p.steps.some(step=>step.kind===kindFilter))&&catalogMatches(query,tr("eventPreset."+p.id),...p.steps.map(step=>tr(step.kind))));
 const [config,setConfig]=useState<EventSchedule|null>(null);
 const [zone,setZone]=useState(""),[steps,setSteps]=useState<EventStep[]>([{kind:"mist",duration:15,intensity:60}]);
 const [selectedStep,setSelectedStep]=useState(0),[editorOpen,setEditorOpen]=useState(false),[presetId,setPresetId]=useState("");
 const [savedSteps,setSavedSteps]=useState(()=>JSON.stringify(steps)),[savedZone,setSavedZone]=useState("");
 const stepsDirty=JSON.stringify(steps)!==savedSteps,zoneDirty=zone!==savedZone;
 const loadSteps=(next:EventStep[])=>{if(stepsDirty&&!window.confirm(t("environment.ui.discardNavigation")))return false;setSteps(next);setSelectedStep(0);setPresetId("");setEditorOpen(false);setSavedSteps(JSON.stringify(next));return true;};
 const choosePreset=(id:string,options=false)=>{if(busy)return false;if(presetId===id){if(options)setEditorOpen(old=>!old);return true;}const next=eventPreset(id);if(!next||!loadSteps(next))return false;setPresetId(id);setEditorOpen(options);return true;};
 const acknowledgeSteps=()=>setSavedSteps(JSON.stringify(steps));
 const acknowledgeEvent=()=>{acknowledgeSteps();setSavedZone(zone);};
 const validSteps=validateEventSteps(steps),total=steps.reduce((n,s)=>n+(Number.isFinite(s.duration)?s.duration:0),0);
 const patchStep=(i:number,change:Partial<EventStep>)=>setSteps(old=>old.map((s,j)=>i===j?{...s,...change}:s));
 const activeIndex=Math.min(selectedStep,steps.length-1),activeStep=steps[activeIndex];
 const moveStep=(i:number,delta:number)=>{const j=i+delta;if(j<0||j>=steps.length)return;setSteps(old=>{const next=[...old];[next[i],next[j]]=[next[j],next[i]];return next;});setSelectedStep(j);};
 const addStep=()=>{if(steps.length>=MAX_EVENT_STEPS||total+3>MAX_EVENT_SECONDS)return;setSelectedStep(steps.length);setSteps(old=>[...old,{kind:"mist",duration:Math.min(15,MAX_EVENT_SECONDS-total),intensity:60}]);};
 const removeStep=(i:number)=>{if(steps.length<=1)return;setSteps(old=>old.filter((_,j)=>j!==i));setSelectedStep(Math.min(i,steps.length-2));};
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),[now,setNow]=useState(Date.now);
 useEnvironmentDraft(gm&&(stepsDirty||zoneDirty),gm&&busy);
 const epoch=useRef(0),role=useRef(gm),sendLock=useRef(false),editorPanel=useRef<HTMLDivElement>(null);role.current=gm;
 useEffect(()=>{if(editorOpen)editorPanel.current?.scrollIntoView({block:"nearest"});},[editorOpen,presetId]);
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
  const offReady=subscribeSceneReady(()=>{epoch.current++;setReady(false);setPaused(false);setEvent(null);setConfig(null);setZones(emptyZones());setZone("");setSavedZone("");setSelectedStep(0);setEditorOpen(false);setPresetId("");setStatus("");void refresh();});
  let seen="";
  const offMeta=subscribeSceneMetadata(meta=>{const next=JSON.stringify([meta[FX_EVENT_KEY]??null,meta[ZONE_SCENE_KEY]??null,meta[EVENT_SCHEDULE_KEY]??null,meta[PAUSE_KEY]??null]);if(next!==seen){seen=next;void refresh();}});
  void refresh();return()=>{live=false;epoch.current++;offReady();offMeta();};
 },[obr.isAvailable,obr.isReady,gm]);
 const send=async(stop=false,requestedId?:string)=>{
  if(!gm||busy||sendLock.current||!ready)return;
  const generation=epoch.current,room=OBR.room.id,current=()=>role.current&&epoch.current===generation&&OBR.room.id===room;
  const changing=!stop&&!!requestedId&&requestedId!==presetId;
  const launchSteps=stop?null:changing?eventPreset(requestedId!):validSteps;
  if(!stop&&(!launchSteps||paused||!!zone&&!zones.zones.some(z=>z.id===zone&&z.enabled)))return;
  if(changing&&stepsDirty&&!window.confirm(t("environment.ui.discardNavigation")))return;
  if(!stop&&eventReserved(event,Date.now())&&!window.confirm(tr("replaceEvent")))return;
  const value=stop?null:parseEvent({v:1,id:crypto.randomUUID(),origin:"manual",...launchSteps![0],start:Date.now(),...(zone?{zoneId:zone}:{}),...(launchSteps!.length>1?{steps:launchSteps!.slice(1)}:{})});
  if(!stop&&!value){setStatus("error");return;}
  sendLock.current=true;setBusy(true);setStatus("");
  try{const ok=await writeEvent(value,event,current);if(current()){setStatus(ok?"saved":"error");if(ok){
   if(!stop){if(changing){setSteps(launchSteps!);setSavedSteps(JSON.stringify(launchSteps));setPresetId(requestedId!);setSelectedStep(0);setEditorOpen(false);setSavedZone(zone);}else acknowledgeEvent();}
   setEvent(value);setNow(Date.now());
  }}}
  catch{if(current())setStatus("error");}finally{sendLock.current=false;setBusy(false);}
 };
 const phase=eventPlayback(event,now),reserved=eventReserved(event,now),activeZones=zones.zones.filter(z=>z.enabled),zoneMissing=!!event?.zoneId&&!activeZones.some(z=>z.id===event.zoneId);
 return <section className="core-ws-surface core-ws-section env-events">
  <h2><Sparkles size={16} aria-hidden="true"/>{t("environment.ui.events")}</h2>
  {!ready?<p role="status">{t("environment.render.noScene")}</p>:<>
   <div className="env-event-status" data-active={reserved}>
    <div className="env-event-status-copy" role="status">
     <strong><span className="env-event-dot" aria-hidden="true"/>{event&&phase.active?tr(phase.event!.kind):reserved?tr("starting"):tr("inactive")}</strong>
     {event&&phase.active&&<small>{tr("step")} {phase.index+1}/{phase.count} · {tr("remaining")} : {Math.ceil(phase.remaining)} s</small>}
     {reserved&&<small>{tr("origin")} : {tr("origin."+(event?.origin??"unknown"))}</small>}
     {zoneMissing&&reserved&&<small>{tr("disabledZone")}</small>}
    </div>
    {gm&&reserved&&<button type="button" disabled={busy} onClick={()=>void send(true)}><Square size={14} aria-hidden="true"/>{tr("stop")}</button>}
   </div>
   {paused&&<p role="status">{tr("pausedEvents")}</p>}
   {gm&&<>
    <label>{tr("scope")}<select disabled={busy} value={zone} onChange={e=>setZone(e.target.value)}><option value="">{tr("scene")}</option>{activeZones.map(z=><option key={z.id} value={z.id}>{z.name}</option>)}{zone&&!activeZones.some(z=>z.id===zone)&&<option value={zone} disabled>{tr("disabledZone")}</option>}</select></label>
    <div className="env-event-heading"><strong><Layers size={15} aria-hidden="true"/>{tr("sequenceTitle")}{presetId?" · "+tr("eventPreset."+presetId):""}</strong><small>{total} s · {steps.length}/{MAX_EVENT_STEPS}</small><button type="button" disabled={busy} aria-expanded={editorOpen} onClick={()=>setEditorOpen(old=>!old)}><Settings size={14} aria-hidden="true"/>{tr("editStep")}</button></div>
    {editorOpen&&<div className="env-event-composer" ref={editorPanel}>
    <div className="env-event-steps" role="group" aria-label={tr("sequenceTitle")}>
     {steps.map((step,i)=>{const Icon=EVENT_ICONS[step.kind];return <button key={i} type="button" data-kind={step.kind} aria-pressed={i===activeIndex} disabled={busy} onClick={()=>setSelectedStep(i)} aria-label={tr("step")+" "+(i+1)+" — "+tr(step.kind)+" — "+(Number.isFinite(step.duration)?step.duration:"—")+" s"}><span className="env-event-step-index">{i+1}</span><Icon size={18} aria-hidden="true"/><span>{tr("kindShort."+step.kind)}</span><small>{Number.isFinite(step.duration)?step.duration:"—"} s</small></button>;})}
     {steps.length<MAX_EVENT_STEPS&&<button type="button" className="env-event-add" disabled={busy||total+3>MAX_EVENT_SECONDS} onClick={addStep}><Plus size={18} aria-hidden="true"/><span>{tr("addStep")}</span></button>}
    </div>
    {activeStep&&<div className="env-item env-event-editor">
     <div className="env-event-heading"><strong>{tr("step")} {activeIndex+1} · {tr("editStep")}</strong>{steps.length>1&&<div className="env-event-tools">
      <button type="button" title={tr("moveEarlier")} aria-label={tr("moveEarlier")} disabled={busy||activeIndex===0} onClick={()=>moveStep(activeIndex,-1)}><ArrowLeft size={15} aria-hidden="true"/></button>
      <button type="button" title={tr("moveLater")} aria-label={tr("moveLater")} disabled={busy||activeIndex===steps.length-1} onClick={()=>moveStep(activeIndex,1)}><ArrowRight size={15} aria-hidden="true"/></button>
      <button type="button" title={tr("removeStep")} aria-label={tr("removeStep")} disabled={busy} onClick={()=>removeStep(activeIndex)}><Trash2 size={15} aria-hidden="true"/></button>
     </div>}</div>
     <div className="env-weather-tiles env-event-kinds" role="group" aria-label={tr("event")}>
      {EVENT_KINDS.map(kind=>{const Icon=EVENT_ICONS[kind],selected=kind===activeStep.kind;return <button key={kind} type="button" aria-pressed={selected} title={tr(kind)} aria-label={tr(kind)} disabled={busy} onClick={()=>patchStep(activeIndex,{kind})}><Icon size={20} aria-hidden="true"/><span>{tr("kindShort."+kind)}</span>{selected&&<Check className="env-tile-check" size={12} aria-hidden="true"/>}</button>;})}
     </div>
     <label>{tr("duration")}<input disabled={busy} type="number" min={3} max={60} step={1} value={Number.isFinite(activeStep.duration)?activeStep.duration:""} onChange={e=>{const duration=e.target.valueAsNumber;patchStep(activeIndex,{duration,...(activeStep.fadeMs!==undefined&&Number.isFinite(duration)?{fadeMs:Math.min(activeStep.fadeMs,Math.max(500,duration*500))}:{})});}}/></label>
     <label className="env-effect-slider"><span>{tr("eventOpacity")}<output>{activeStep.intensity}%</output></span><input disabled={busy} type="range" min={0} max={100} value={activeStep.intensity} onChange={e=>patchStep(activeIndex,{intensity:e.target.valueAsNumber})}/></label>
     <EnvironmentDisclosure key={activeIndex} label={tr("transitions")+(activeStep.fadeMs!==undefined?" · "+(Number.isFinite(activeStep.fadeMs)?activeStep.fadeMs/1000:"—")+" s":"")}>
      <label><input disabled={busy} type="checkbox" checked={activeStep.fadeMs!==undefined} onChange={e=>patchStep(activeIndex,{fadeMs:e.target.checked?1000:undefined})}/>{tr("customFade")}</label>
      {activeStep.fadeMs!==undefined&&<label>{tr("fadeSeconds")}<input disabled={busy} type="number" min={.5} max={Math.min(5,Math.max(.5,activeStep.duration/2))} step={.5} value={Number.isFinite(activeStep.fadeMs)?activeStep.fadeMs/1000:""} onChange={e=>patchStep(activeIndex,{fadeMs:Math.round(e.target.valueAsNumber*1000)})}/></label>}
     </EnvironmentDisclosure>
    </div>}
    </div>}
    {!validSteps&&<p className="core-ws-error" role="status">{tr("invalidSequence")}</p>}
    <div className="env-event-launch"><button type="button" className="env-primary" disabled={busy||paused||!validSteps||!!zone&&!activeZones.some(z=>z.id===zone)} onClick={()=>void send()}><Play size={16} aria-hidden="true"/>{tr("launch")} · {total} s</button></div>
    <div className="env-event-heading"><strong>{tr("presetsTitle")}</strong></div>
    <EnvironmentCatalogToolbar query={query} onQuery={setQuery} count={filteredPresets.length} total={EVENT_PRESETS.length} disabled={busy} filter={kindFilter} onFilter={setKindFilter} filterLabel={tr("event")} choices={EVENT_KINDS.map(kind=>({value:kind,label:tr(kind)}))} placeholder={tr("searchPresets")}/>
    <div className="env-library-grid env-preview-grid env-event-catalog" role="group" aria-label={tr("presetsTitle")}>
     {filteredPresets.map(p=>{
      const selected=presetId===p.id,label=tr("eventPreset."+p.id),sequence=selected?steps:p.steps,duration=sequence.reduce((n,step)=>n+(Number.isFinite(step.duration)?step.duration:0),0),kinds=[...new Set(sequence.map(step=>step.kind))],Icon=PRESET_ICONS[p.id]??EVENT_ICONS[p.steps[0].kind];
      const disabled=busy||paused||!!zone&&!activeZones.some(z=>z.id===zone)||!validateEventSteps(sequence);
      return <div key={p.id} className="env-preview-card" data-selected={selected}>
       <button type="button" className="env-preview-tile" aria-pressed={selected} disabled={busy} onClick={()=>choosePreset(p.id)}>
        <EnvironmentPreviewArt collection="event" id={p.id} selected={selected}><Icon size={34}/></EnvironmentPreviewArt>
        <span className="env-preview-card-copy"><strong>{label}</strong><small>{duration} s · {tr(sequence.length===1?"singleStep":"stepCount").replace("{count}",String(sequence.length))}</small></span>
        <span className="env-preview-meta" title={kinds.map(k=>tr(k)).join(" · ")}>{kinds.map(k=>{const Glyph=EVENT_ICONS[k];return <Glyph key={k} size={14} aria-label={tr(k)}/>;})}</span>
       </button>
       <div className="env-preview-card-actions">
        <button type="button" className="env-preview-action" disabled={disabled} aria-label={tr("launch")+" — "+label} onClick={()=>void send(false,p.id)}><Play size={13} aria-hidden="true"/>{tr("launch")}</button>
        <button type="button" className="env-preview-gear" aria-label={tr("editStep")+" — "+label} title={tr("editStep")} aria-expanded={selected&&editorOpen} disabled={busy} onClick={()=>choosePreset(p.id,true)}><Settings size={15} aria-hidden="true"/></button>
       </div>
      </div>;
     })}
    </div>
    {roomId&&<EnvironmentEventLibrary key={roomId} room={roomId} steps={steps} busy={busy} onLoad={loadSteps} onSaved={acknowledgeSteps}/>}
    <EnvironmentEventSchedule key={sceneEpoch} config={config} preview={preview} calendarEnabled={calendarEnabled} zone={zone} zones={zones.zones} steps={steps} paused={paused} reserved={reserved} busy={busy} current={scopeCurrent} onAdded={acknowledgeEvent}/>
   </>}
  </>}
  {status&&<p role="status">{tr(status)}</p>}
  <EnvironmentDisclosure label={t("environment.ui.details")}><p>{tr("sequenceHelp")}</p></EnvironmentDisclosure>
 </section>;
}
