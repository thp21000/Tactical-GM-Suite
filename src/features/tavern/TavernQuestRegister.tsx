import {useState,useRef} from "react";
import {Edit3,ScrollText} from "lucide-react";
import {useI18n} from "../../i18n";
import {ModalDialog} from "../../shared/components/ModalDialog";
import {TavernQuestFields} from "./TavernNarrativeFields";
import {questStatuses,type TavernQuest} from "./tavernNpcModel";
import type {TavernLifeEntry} from "./tavernLifeModel";
import type {Tavern} from "./tavernModel";
import {matchesTavernSearch} from "./tavernDashboardModel";
export function TavernQuestRegister({tavern,entry,busy,run}:{tavern:Tavern;entry:TavernLifeEntry;busy:boolean;run:(change:(e:TavernLifeEntry)=>TavernLifeEntry)=>Promise<boolean>}){
 const {t}=useI18n(),tr=(k:string)=>t("tavern."+k),[search,setSearch]=useState(""),[status,setStatus]=useState("all"),[draft,setDraft]=useState<{personId:string;base:TavernQuest;value:TavernQuest}|null>(null),[error,setError]=useState("");
 const lock=useRef(false);
 const rows=entry.people.flatMap(p=>(p.quests??[]).map(q=>({person:p,quest:q}))).filter(({person,quest})=>(status==="all"||quest.status===status)&&matchesTavernSearch(search,[person.name,quest.title,quest.objective]));
 const save=async()=>{if(!draft||busy||lock.current)return;const d=draft;lock.current=true;setError("");try{const ok=await run(e=>{const current=e.people.find(p=>p.id===d.personId)?.quests?.find(q=>q.id===d.base.id);if(JSON.stringify(current)!==JSON.stringify(d.base))throw Error("wizardConflict");return {...e,people:e.people.map(p=>p.id===d.personId?{...p,quests:(p.quests??[]).map(q=>q.id===d.base.id?d.value:q)}:p)};});if(ok)setDraft(null);else setError("wizardConflict");}finally{lock.current=false;}};
 return <section className="core-ws-surface"><h2><ScrollText size={16}/> {tr("quests")}</h2><p>{tr("questRegisterHint")}</p><label>{tr("searchQuests")}<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label><label>{tr("questStatus")}<select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">{tr("filterAll")}</option>{questStatuses.map(s=><option key={s} value={s}>{tr("quest."+s)}</option>)}</select></label>
 {rows.length?rows.map(({person,quest:q})=><article className="tavern-life-card" key={person.id+"/"+q.id}><div className="core-ws-line"><strong>{q.title}</strong><small>{tr("quest."+q.status)}</small></div><p>{person.name}</p><p>{q.objective}</p><div className="tavern-life-private">{q.success?<p>{tr("questSuccess")} : {q.success}</p>:null}<p>{q.secret}</p></div><button type="button" disabled={busy} onClick={()=>{setError("");setDraft({personId:person.id,base:q,value:{...q}});}}><Edit3 size={14}/>{tr("edit")}</button></article>):<p>{tr("questEmpty")}</p>}
 {draft?<ModalDialog label={tr("quests")} onClose={()=>{if(!busy)setDraft(null);}}><form onSubmit={e=>{e.preventDefault();void save();}}><div className="tgm-dialog__body tavern-form"><TavernQuestFields value={draft.value} tavern={tavern} onPatch={patch=>setDraft(d=>d?{...d,value:{...d.value,...patch}}:d)} error={error}/></div><footer className="tgm-dialog__footer"><button type="button" disabled={busy} onClick={()=>setDraft(null)}>{tr("cancel")}</button><button type="submit" disabled={busy||!draft.value.title.trim()||!draft.value.objective.trim()}>{tr("save")}</button></footer></form></ModalDialog>:null}</section>;
}
