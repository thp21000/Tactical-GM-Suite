import {useEffect,useState} from "react";
import {CalendarDays,Clock,Trash2} from "lucide-react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import {useEnvironmentDraft} from "./EnvironmentDraftGuard";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {calendarEventMinute,scheduleClock,MAX_EVENT_SCHEDULES,type EventSchedule,type ScheduledEvent} from "./eventScheduleModel";
import {editEventSchedule} from "./eventScheduleService";
import {validateEventSteps} from "./eventPresets";
import type {EventStep} from "./environmentFxModel";
import type {ClimatePreview} from "./calendarBridge";
import type {EnvironmentZone} from "./zoneModel";
const pad=(n:number)=>String(n).padStart(2,"0");
export function EnvironmentEventSchedule({config,preview,calendarEnabled,zone,zones,steps,paused,reserved,busy,current,onAdded}:{config:EventSchedule|null;preview:ClimatePreview|null;calendarEnabled:boolean;zone:string;zones:EnvironmentZone[];steps:EventStep[];paused:boolean;reserved:boolean;busy:boolean;current:()=>boolean;onAdded:()=>void}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.events."+key);
 const [self,setSelf]=useState(""),[days,setDays]=useState(0),[time,setTime]=useState("18:00"),[repeat,setRepeat]=useState<ScheduledEvent["repeat"]>("once"),[saving,setSaving]=useState(false),[status,setStatus]=useState("");
 const [savedDraft,setSavedDraft]=useState(()=>JSON.stringify([days,time,repeat]));
 const draft=JSON.stringify([days,time,repeat]);
 useEnvironmentDraft(draft!==savedDraft,saving);
 useEffect(()=>{let active=true;void OBR.player.getId().then(id=>{if(active)setSelf(id);}).catch(()=>undefined);return()=>{active=false;};},[]);
 const [h,m]=time.split(":").map(Number),now=preview?calendarEventMinute(preview.climate):null;
 const due=preview&&Number.isInteger(days)&&days>=0&&days<=3650?calendarEventMinute({absoluteDay:preview.climate.absoluteDay+days,hour:h,minute:m}):null;
 const validSteps=validateEventSteps(steps),mine=!config||config.owner===self,disabled=busy||saving||!self;
 const run=async(action:Parameters<typeof editEventSchedule>[1])=>{
  if(disabled||!current())return;setSaving(true);setStatus("");
  try{const ok=await editEventSchedule(config,action,current);if(current()){setStatus(ok?"saved":"error");if(ok&&action.kind==="add"){setSavedDraft(draft);onAdded();}}}
  catch{if(current())setStatus("error");}finally{setSaving(false);}
 };
 const add=()=>{if(due===null||now===null||due<=now||!validSteps||!calendarEnabled)return;void run({kind:"add",entry:{id:crypto.randomUUID(),nextMinute:due,repeat,...(zone?{zoneId:zone}:{}),steps:validSteps}});};
 const label=(n:number)=>{const d=scheduleClock(n);return tr("absoluteDay")+" "+d.day+" · "+pad(d.hour)+":"+pad(d.minute);};
 return <EnvironmentDisclosure label={tr("scheduleTitle")+" · "+(config?.entries.length??0)}>
  {(paused||reserved)&&<p role="status">{tr(paused?"schedulePaused":"scheduleBusy")}</p>}
  {!calendarEnabled||now===null?<p>{tr("calendarUnavailable")}</p>:<div className="env-event-calendar"><Clock size={15} aria-hidden="true"/><span><small>{tr("calendarNow")}</small><strong>{label(now)}</strong></span></div>}
  {!mine&&<><p>{tr("otherOwner")}</p><button type="button" disabled={disabled} onClick={()=>{if(window.confirm(tr("takeoverConfirm")))void run({kind:"takeover"});}}>{tr("takeover")}</button></>}
  <div className="env-event-date-fields"><label>{tr("days")} <input type="number" min={0} max={3650} step={1} value={Number.isFinite(days)?days:""} disabled={disabled||!mine||!calendarEnabled} onChange={e=>setDays(e.target.valueAsNumber)}/></label>
  <label>{tr("atTime")} <input type="time" value={time} disabled={disabled||!mine||!calendarEnabled} onChange={e=>setTime(e.target.value)}/></label></div>
  <label>{tr("recurrence")} <select value={repeat} disabled={disabled||!mine||!calendarEnabled} onChange={e=>setRepeat(e.target.value as ScheduledEvent["repeat"])}><option value="once">{tr("once")}</option><option value="daily">{tr("daily")}</option></select></label>
  {due!==null&&<small>{label(due)}{now!==null&&due<=now?" · "+tr("futureOnly"):""}</small>}
  <button type="button" className="env-primary" disabled={disabled||!mine||!calendarEnabled||now===null||due===null||due<=now||!validSteps||!!zone&&!zones.some(z=>z.id===zone&&z.enabled)||(config?.entries.length??0)>=MAX_EVENT_SCHEDULES} onClick={add}><CalendarDays size={14} aria-hidden="true"/>{tr("scheduleDraft")}</button>
  <div className="env-event-heading"><strong>{tr("pending")}</strong><small>{config?.entries.length??0}/{MAX_EVENT_SCHEDULES}</small></div>
  {config?.entries.map(e=><div className="env-item" key={e.id}>
   <strong>{label(e.nextMinute)} · {tr(e.repeat)}</strong>
   <small>{e.steps.map(s=>t("environment.fx."+s.kind)).join(" → ")} · {e.steps.reduce((n,s)=>n+s.duration,0)} s</small>
   <small>{e.zoneId?zones.find(z=>z.id===e.zoneId)?.name??t("environment.fx.disabledZone"):t("environment.fx.scene")}</small>
   {e.zoneId&&!zones.some(z=>z.id===e.zoneId&&z.enabled)&&<small>{tr("scheduleZoneDisabled")}</small>}
   {now!==null&&e.nextMinute<=now&&<small>{tr("scheduleDue")}</small>}
   <button type="button" disabled={disabled||!mine} onClick={()=>{if(window.confirm(tr("cancelConfirm")))void run({kind:"remove",id:e.id});}}><Trash2 size={14} aria-hidden="true"/>{tr("cancel")}</button>
  </div>)}
  {status&&<p role="status">{tr(status)}</p>}
  <EnvironmentDisclosure label={t("environment.ui.details")}><small>{tr("scheduleHelp")}</small></EnvironmentDisclosure>
 </EnvironmentDisclosure>;
}
