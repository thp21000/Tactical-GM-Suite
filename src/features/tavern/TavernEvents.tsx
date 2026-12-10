import {useEffect,useState} from "react";
import {Dices,Plus,Edit3,Trash2,Play,Check} from "lucide-react";
import {useI18n} from "../../i18n";
import {ModalDialog} from "../../shared/components/ModalDialog";
import {subscribeCalendarProjectUpdates} from "../calendar/vendor/storage/projectSync";
import {readCampaignClock,calendarStorageKey,campaignDayLabel,type CampaignClock} from "./tavernBookingStorage";
import type {Tavern} from "./tavernModel";
import type {TavernLifeEntry} from "./tavernLifeModel";
import {eventCategories,eventRarities,eventStatuses,createEvent,eventReady,MAX_EVENTS,MAX_ROOM_EVENTS,MAX_PUBLIC_EVENTS,EVENT_TEMPLATE_COUNT,type TavernEvent,type EventCategory,type EventRarity,type EventStatus} from "./tavernEventModel";
import {drawEvent} from "./generators/eventGenerator";
export function TavernEvents({roomId,tavern,entry,roomCount,busy,run}:{roomId:string;tavern:Tavern;entry:TavernLifeEntry;roomCount:number;busy:boolean;run:(change:(entry:TavernLifeEntry)=>TavernLifeEntry)=>Promise<boolean>}){
 const {t,language}=useI18n(),tr=(key:string)=>t("tavern."+key);
 const [category,setCategory]=useState<"all"|EventCategory>("all"),[rarity,setRarity]=useState<"all"|EventRarity>("all"),[draft,setDraft]=useState<TavernEvent|null>(null),[confirm,setConfirm]=useState(""),[error,setError]=useState("");
 const [clock,setClock]=useState<CampaignClock|null>(()=>readCampaignClock(roomId));
 useEffect(()=>{
  const refresh=()=>setClock(readCampaignClock(roomId));
  refresh();const off=subscribeCalendarProjectUpdates(m=>{if(m.storageKey===calendarStorageKey(roomId))refresh();});
  const storage=(e:StorageEvent)=>{if(e.key===null||e.key===calendarStorageKey(roomId))refresh();};
  window.addEventListener("storage",storage);return()=>{off();window.removeEventListener("storage",storage);};
 },[roomId]);
 const events=entry.events??[],canAdd=events.length<MAX_EVENTS&&roomCount<MAX_ROOM_EVENTS;
 const hour=clock?.project.currentTime.hour;
 const clockLabel=(value:CampaignClock|null)=>value?campaignDayLabel(value,value.day)+" · "+String(value.project.currentTime.hour).padStart(2,"0")+":"+String(value.project.currentTime.minute).padStart(2,"0"):"";
 const start=(random:boolean)=>{
  if(!canAdd||busy)return;setError("");
  const fresh=readCampaignClock(roomId);setClock(fresh);
  const event=random?drawEvent({kind:tavern.kind,standing:tavern.standing,crowd:entry.crowd,hour:fresh?.project.currentTime.hour},{category:category==="all"?undefined:category,rarity:rarity==="all"?undefined:rarity},events,t,Math.random,crypto.randomUUID(),language):createEvent(tr("eventNew"));
  if(!event){setError("eventNoMatch");return;}
  setDraft({...event,dateLabel:clockLabel(fresh)});
 };
 const patch=(p:Partial<TavernEvent>)=>setDraft(d=>d?{...d,...p}:d);
 const condition=(patchValue:Partial<NonNullable<TavernEvent["condition"]>>)=>setDraft(d=>d?{...d,condition:{...d.condition,...patchValue}}:d);
 const save=()=>{
  if(!draft||busy)return;const d=draft;setError("");
  void run(e=>{const before=e.events?.find(x=>x.id===d.id);if(d.status==="active"&&before?.status!=="active"&&!eventReady(d,e,readCampaignClock(roomId)?.project.currentTime.hour))throw Error("eventCondition");return {...e,events:before?(e.events??[]).map(x=>x.id===d.id?d:x):[...(e.events??[]),d]};}).then(ok=>{if(ok)setDraft(null);else setError("lifeLimit");});
 };
 const changeStatus=(id:string,status:EventStatus)=>{setError("");void run(e=>{const current=e.events?.find(x=>x.id===id);if(!current||status==="active"&&(current.status!=="planned"||!eventReady(current,e,readCampaignClock(roomId)?.project.currentTime.hour))||status==="resolved"&&current.status!=="active")throw Error("eventCondition");return {...e,events:(e.events??[]).map(x=>x.id===id?{...x,status,...(status==="resolved"?{shared:false}:{})}:x)};}).then(ok=>{if(!ok)setError("lifeLimit");});};
 const otherPublic=events.filter(e=>e.status==="active"&&e.shared&&e.id!==draft?.id).length;
 return <>
 <section className="core-ws-surface"><h2><Dices size={16}/> {tr("events")} · {EVENT_TEMPLATE_COUNT}</h2><p>{tr("eventHelp")}</p>
  <div className="tavern-life-card"><strong>{tr("eventContext")}</strong><p>{tr("kind."+tavern.kind)} · {tr("standing."+tavern.standing)} · {tr("crowd."+entry.crowd)}</p><p>{hour===undefined?tr("eventNoCalendar"):clockLabel(clock)}</p></div>
  <div className="tavern-fields"><label>{tr("eventCategory")}<select value={category} onChange={e=>setCategory(e.target.value as "all"|EventCategory)}><option value="all">{tr("eventAny")}</option>{eventCategories.map(c=><option key={c} value={c}>{tr("event.category."+c)}</option>)}</select></label>
  <label>{tr("eventRarity")}<select value={rarity} onChange={e=>setRarity(e.target.value as "all"|EventRarity)}><option value="all">{tr("eventAny")}</option>{eventRarities.map(r=><option key={r} value={r}>{tr("event.rarity."+r)}</option>)}</select></label></div>
  <div className="core-ws-actions"><button type="button" disabled={busy||!canAdd} onClick={()=>start(true)}><Dices size={14}/>{tr("eventGenerate")}</button><button type="button" disabled={busy||!canAdd} onClick={()=>start(false)}><Plus size={14}/>{tr("eventCreate")}</button></div>
  <p>{tr("eventLimit")}</p>{error?<p role="alert" className="core-ws-error">{tr(error)}</p>:null}
 </section>
 <section className="core-ws-surface"><h2>{tr("eventHistory")} · {events.length}</h2><p>{tr("eventShareHelp")}</p><div className="tavern-life-list">{events.length?[...events].reverse().map(e=><article key={e.id} className="tavern-life-card"><div className="core-ws-line"><strong>{e.title}</strong><small>{tr("event.status."+e.status)}</small></div><small>{tr("event.category."+e.category)} · {tr("event.rarity."+e.rarity)}{e.shared?" · "+tr("markedPublic"):""}</small>{e.dateLabel?<small>{e.dateLabel}</small>:null}<p>{e.text}</p>{e.status==="planned"&&e.condition?<p>{tr(eventReady(e,entry,hour)?"eventReady":"eventNotReady")}</p>:null}{e.secret?<div className="tavern-life-private"><strong>{tr("eventSecret")}</strong><p>{e.secret}</p></div>:null}
  <div className="core-ws-actions">{e.status==="planned"?<button type="button" disabled={busy||!eventReady(e,entry,hour)||e.shared&&events.filter(x=>x.status==="active"&&x.shared).length>=MAX_PUBLIC_EVENTS} onClick={()=>changeStatus(e.id,"active")}><Play size={14}/>{tr("eventActivate")}</button>:e.status==="active"?<button type="button" disabled={busy} onClick={()=>changeStatus(e.id,"resolved")}><Check size={14}/>{tr("eventResolve")}</button>:null}<button type="button" disabled={busy} onClick={()=>{setError("");setDraft({...e});}}><Edit3 size={14}/>{tr("edit")}</button><button type="button" disabled={busy} onClick={()=>setConfirm(e.id)}><Trash2 size={14}/>{tr("delete")}</button></div></article>):<p>{tr("eventNoHistory")}</p>}</div></section>
 {draft?<ModalDialog label={tr("events")} onClose={()=>{if(!busy)setDraft(null);}}><form className="tavern-edit-form" onSubmit={e=>{e.preventDefault();save();}}><div className="tgm-dialog__body tavern-form">
 {error?<p role="alert" className="core-ws-error">{tr(error)}</p>:null}
 <label>{tr("eventTitle")}<input required maxLength={120} value={draft.title} onChange={e=>patch({title:e.target.value})}/></label>
 <div className="tavern-fields"><label>{tr("eventCategory")}<select value={draft.category} onChange={e=>patch({category:e.target.value as EventCategory})}>{eventCategories.map(c=><option key={c} value={c}>{tr("event.category."+c)}</option>)}</select></label><label>{tr("eventRarity")}<select value={draft.rarity} onChange={e=>patch({rarity:e.target.value as EventRarity})}>{eventRarities.map(r=><option key={r} value={r}>{tr("event.rarity."+r)}</option>)}</select></label></div>
 <label>{tr("eventStatus")}<select value={draft.status} onChange={e=>patch({status:e.target.value as EventStatus,...(e.target.value==="resolved"?{shared:false}:{})})}>{eventStatuses.map(s=><option key={s} value={s}>{tr("event.status."+s)}</option>)}</select></label>
 <label>{tr("eventText")}<textarea required rows={3} maxLength={600} value={draft.text} onChange={e=>patch({text:e.target.value})}/></label>
 <label>{tr("eventSecret")}<textarea rows={4} maxLength={1000} value={draft.secret} onChange={e=>patch({secret:e.target.value})}/></label>
 <details><summary>{tr("eventConditions")}</summary><p>{tr("eventConditionHint")}</p><label>{tr("crowd")}<select value={draft.condition?.crowd??""} onChange={e=>condition({crowd:(e.target.value||undefined) as NonNullable<TavernEvent["condition"]>["crowd"]})}><option value="">{tr("eventAny")}</option>{(["empty","quiet","lively","full"] as const).map(c=><option key={c} value={c}>{tr("crowd."+c)}</option>)}</select></label><label>{tr("eventRequiredNpc")}<select value={draft.condition?.personId??""} onChange={e=>condition({personId:e.target.value||undefined})}><option value="">{tr("eventAny")}</option>{draft.condition?.personId&&!entry.people.some(p=>p.id===draft.condition?.personId)?<option value={draft.condition.personId}>{tr("eventNotReady")}</option>:null}{entry.people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label className="tavern-check"><input type="checkbox" checked={!!draft.condition?.hours} onChange={e=>condition({hours:e.target.checked?[18,6]:undefined})}/>{tr("eventHourWindow")}</label>{draft.condition?.hours?([0,1] as const).map(i=><label key={i}>{tr(i===0?"eventHourStart":"eventHourEnd")}<input type="number" min={0} max={23} step={1} required value={draft.condition!.hours![i]} onChange={e=>{const hours=[...draft.condition!.hours!] as [number,number];hours[i]=Number(e.target.value);condition({hours});}}/></label>):null}</details>
 {draft.dateLabel?<p>{tr("eventDate")} : {draft.dateLabel}</p>:null}
 <label className="tavern-check"><input type="checkbox" checked={draft.shared} disabled={draft.status==="resolved"||!draft.shared&&draft.status==="active"&&otherPublic>=MAX_PUBLIC_EVENTS} onChange={e=>patch({shared:e.target.checked})}/>{tr("eventShare")}</label><p>{tr("eventShareHelp")}</p>
 </div><footer className="tgm-dialog__footer"><button type="button" disabled={busy} onClick={()=>setDraft(null)}>{tr("cancel")}</button><button type="submit" disabled={busy||!draft.title.trim()||!draft.text.trim()||draft.condition?.hours!==undefined&&draft.condition.hours[0]===draft.condition.hours[1]||draft.status==="active"&&events.find(e=>e.id===draft.id)?.status!=="active"&&!eventReady(draft,entry,hour)||draft.shared&&draft.status==="active"&&otherPublic>=MAX_PUBLIC_EVENTS}>{tr("save")}</button></footer></form></ModalDialog>:null}
 {confirm?<ModalDialog label={tr("delete")} onClose={()=>{if(!busy)setConfirm("");}}><div className="tgm-dialog__body"><p>{tr("lifeDelete")}</p></div><footer className="tgm-dialog__footer"><button type="button" disabled={busy} onClick={()=>setConfirm("")}>{tr("cancel")}</button><button type="button" disabled={busy} onClick={()=>void run(x=>({...x,events:(x.events??[]).filter(e=>e.id!==confirm)})).then(ok=>{if(ok)setConfirm("");})}>{tr("delete")}</button></footer></ModalDialog>:null}
 </>;
}
