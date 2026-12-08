import {TavernGames} from "./TavernGames";
import {TavernEvents} from "./TavernEvents";
import type {Tavern} from "./tavernModel";
import {useEffect,useRef,useState} from "react";
import {Users,MessageCircle,Dices,Plus,Edit3,Trash2} from "lucide-react";
import {useI18n} from "../../i18n";
import {SectionTabs} from "../../shared/components/SectionTabs";
import {ModalDialog} from "../../shared/components/ModalDialog";
import {crowds,personRoles,truths,emptyLife,emptyLifeRegister,createPerson,createRumor,generatePerson,generateRumor,lifeStorageKey,MAX_PEOPLE,MAX_RUMORS,MAX_PUBLIC_RUMORS,MAX_LIFE_ENTRIES,type Crowd,type PersonRole,type Truth,type TavernPerson,type TavernRumor,type TavernLifeEntry,type LifeRegister} from "./tavernLifeModel";
import {readLifeRegister,modifyLife} from "./tavernLifeStorage";

type Draft={kind:"person";value:TavernPerson}|{kind:"rumor";value:TavernRumor};
type Filter="all"|PersonRole;
export function TavernLife({roomId,available,tavern}:{roomId:string;available:boolean;tavern:Tavern}){
 const tavernId=tavern.id;
 const {t}=useI18n(),tr=(key:string)=>t("tavern."+key);
 const [reg,setReg]=useState<LifeRegister>(emptyLifeRegister),[loaded,setLoaded]=useState(false),[tab,setTab]=useState<"people"|"rumors"|"events"|"games">("people"),[filter,setFilter]=useState<Filter>("all");
 const [draft,setDraft]=useState<Draft|null>(null),[confirm,setConfirm]=useState<{kind:Draft["kind"];id:string}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[saved,setSaved]=useState(false);
 const live=useRef(false),lock=useRef(false);
 useEffect(()=>{
  live.current=true;
  const refresh=()=>{try{setReg(readLifeRegister(roomId));setLoaded(true);}catch{setLoaded(false);setError("invalid");}};
  refresh();
  const storage=(e:StorageEvent)=>{if(e.key===null||e.key===lifeStorageKey(roomId))refresh();};
  window.addEventListener("storage",storage);
  return()=>{live.current=false;window.removeEventListener("storage",storage);};
 },[roomId]);
 const entry=reg.establishments.find(e=>e.tavernId===tavernId)??emptyLife(tavernId);
 const total=reg.establishments.reduce((n,e)=>n+e.people.length+e.rumors.length,0);
 const run=async(change:(entry:TavernLifeEntry)=>TavernLifeEntry)=>{
  if(lock.current||!loaded)return false;
  lock.current=true;setBusy(true);setError("");setSaved(false);
  try{const next=await modifyLife(roomId,tavernId,available,()=>live.current,change);if(live.current){setReg(next);setSaved(true);}return true;}
  catch{if(live.current)setError("lifeLimit");return false;}
  finally{lock.current=false;if(live.current)setBusy(false);}
 };
 const patchPerson=(patch:Partial<TavernPerson>)=>setDraft(d=>d?.kind==="person"?{...d,value:{...d.value,...patch}}:d);
 const patchRumor=(patch:Partial<TavernRumor>)=>setDraft(d=>d?.kind==="rumor"?{...d,value:{...d.value,...patch}}:d);
 const save=()=>{
  if(!draft)return;const d=draft;
  void run(e=>d.kind==="person"?{...e,people:e.people.some(p=>p.id===d.value.id)?e.people.map(p=>p.id===d.value.id?d.value:p):[...e.people,d.value]}:{...e,rumors:e.rumors.some(r=>r.id===d.value.id)?e.rumors.map(r=>r.id===d.value.id?d.value:r):[...e.rumors,d.value]}).then(ok=>{if(ok)setDraft(null);});
 };
 const people=entry.people.filter(p=>filter==="all"||p.role===filter);
 const canPerson=total<MAX_LIFE_ENTRIES&&entry.people.length<MAX_PEOPLE,canRumor=total<MAX_LIFE_ENTRIES&&entry.rumors.length<MAX_RUMORS;
 const otherShared=entry.rumors.filter(r=>r.shared&&(draft?.kind!=="rumor"||r.id!==draft.value.id)).length;
 return <>
  <section className="core-ws-surface"><h2><Users size={16}/> {tr("life")}</h2><p>{tr("privateLife")}</p>
   <label>{tr("crowd")}<select disabled={!loaded||busy} value={entry.crowd} onChange={e=>{const crowd=e.target.value as Crowd;void run(x=>({...x,crowd}));}}>{crowds.map(c=><option key={c} value={c}>{tr("crowd."+c)}</option>)}</select></label>
   <p>{t("tavern.peopleCount",{count:entry.people.filter(p=>p.present).length})}</p>
  </section>
  {error?<p role="alert" className="core-ws-error">{tr(error)}</p>:null}{saved?<p role="status">{tr("saved")}</p>:null}
  {loaded?<><SectionTabs<"people"|"rumors"|"events"|"games"> label={tr("life")} value={tab} onChange={setTab} items={[{id:"people",label:tr("people"),icon:<Users size={15}/>},{id:"rumors",label:tr("rumors"),icon:<MessageCircle size={15}/>},{id:"events",label:tr("events"),icon:<Dices size={15}/>},{id:"games",label:tr("games"),icon:<Dices size={15}/>}]}/>
  {tab==="people"?<section className="core-ws-surface">
   <div className="core-ws-actions"><button type="button" disabled={busy||!canPerson} onClick={()=>setDraft({kind:"person",value:createPerson(tr("newPerson"))})}><Plus size={14}/>{tr("addPerson")}</button><button type="button" disabled={busy||!canPerson} onClick={()=>setDraft({kind:"person",value:generatePerson(t)})}><Dices size={14}/>{tr("generatePerson")}</button></div>
   <label>{tr("personRole")}<select value={filter} onChange={e=>setFilter(e.target.value as Filter)}><option value="all">{tr("allPeople")}</option>{personRoles.map(r=><option key={r} value={r}>{tr("role."+r)}</option>)}</select></label>
   <div className="tavern-life-list">{people.length?people.map(p=><article className="tavern-life-card" key={p.id}><div className="core-ws-line"><strong>{p.name}</strong><small>{tr("role."+p.role)}</small></div>
   <p>{[p.profession,p.personality,p.mood].filter(Boolean).join(" · ")}</p>{p.description?<p>{p.description}</p>:null}{p.secret?<div className="tavern-life-private"><strong>{tr("personSecret")}</strong><p>{p.secret}</p></div>:null}
   <label className="tavern-check"><input type="checkbox" checked={p.present} disabled={busy} onChange={e=>{const present=e.target.checked;void run(x=>({...x,people:x.people.map(a=>a.id===p.id?{...a,present}:a)}));}}/>{tr(p.present?"present":"absent")}</label>
   <div className="core-ws-actions"><button type="button" disabled={busy} onClick={()=>setDraft({kind:"person",value:{...p}})}><Edit3 size={14}/>{tr("edit")}</button><button type="button" disabled={busy} onClick={()=>setConfirm({kind:"person",id:p.id})}><Trash2 size={14}/>{tr("delete")}</button></div></article>):<p>{tr("noPeople")}</p>}</div>
  </section>:tab==="rumors"?<section className="core-ws-surface"><p>{tr("shareHelp")}</p><p>{entry.rumors.filter(r=>r.shared).length} / {MAX_PUBLIC_RUMORS} · {tr("markedPublic")}</p>
   <div className="core-ws-actions"><button type="button" disabled={busy||!canRumor} onClick={()=>setDraft({kind:"rumor",value:createRumor(tr("newRumor"))})}><Plus size={14}/>{tr("addRumor")}</button><button type="button" disabled={busy||!canRumor} onClick={()=>setDraft({kind:"rumor",value:generateRumor(t)})}><Dices size={14}/>{tr("generateRumor")}</button></div>
   <div className="tavern-life-list">{entry.rumors.length?entry.rumors.map(r=><article className="tavern-life-card" key={r.id}><div className="core-ws-line"><strong>{r.title}</strong><small>{tr(r.shared?"markedPublic":"privateRumor")}</small></div><p>{r.text}</p>{r.source?<small>{r.source}</small>:null}<div className="tavern-life-private"><strong>{tr("truth."+r.truth)}</strong>{r.secret?<p>{r.secret}</p>:null}</div><div className="core-ws-actions"><button type="button" disabled={busy} onClick={()=>setDraft({kind:"rumor",value:{...r}})}><Edit3 size={14}/>{tr("edit")}</button><button type="button" disabled={busy} onClick={()=>setConfirm({kind:"rumor",id:r.id})}><Trash2 size={14}/>{tr("delete")}</button></div></article>):<p>{tr("noRumors")}</p>}</div>
  </section>:tab==="events"?<TavernEvents key={tavernId} roomId={roomId} tavern={tavern} entry={entry} roomCount={reg.establishments.reduce((n,e)=>n+(e.events?.length??0),0)} busy={busy} run={run}/>:<TavernGames key={tavernId} roomId={roomId} available={available} tavernId={tavernId} entry={entry} roomCount={reg.establishments.reduce((n,e)=>n+(e.contests?.length??0),0)} busy={busy} run={run}/>}</>:null}
  {draft?<ModalDialog label={tr(draft.kind==="person"?"people":"rumors")} onClose={()=>{if(!busy)setDraft(null);}}><form className="tavern-edit-form" onSubmit={e=>{e.preventDefault();save();}}><div className="tgm-dialog__body tavern-form">
   {error?<p role="alert" className="core-ws-error">{tr(error)}</p>:null}
   {draft.kind==="person"?<>
    <label>{tr("name")}<input required maxLength={100} value={draft.value.name} onChange={e=>patchPerson({name:e.target.value})}/></label>
    <label>{tr("personRole")}<select value={draft.value.role} onChange={e=>patchPerson({role:e.target.value as PersonRole})}>{personRoles.map(r=><option key={r} value={r}>{tr("role."+r)}</option>)}</select></label>
    <label>{tr("profession")}<input maxLength={100} value={draft.value.profession} onChange={e=>patchPerson({profession:e.target.value})}/></label>
    <label>{tr("personality")}<input maxLength={160} value={draft.value.personality} onChange={e=>patchPerson({personality:e.target.value})}/></label>
    <label>{tr("mood")}<input maxLength={100} value={draft.value.mood} onChange={e=>patchPerson({mood:e.target.value})}/></label>
    <label>{tr("personPublic")}<textarea rows={2} maxLength={500} value={draft.value.description} onChange={e=>patchPerson({description:e.target.value})}/></label>
    <label>{tr("personSecret")}<textarea rows={3} maxLength={600} value={draft.value.secret} onChange={e=>patchPerson({secret:e.target.value})}/></label>
    <label className="tavern-check"><input type="checkbox" checked={draft.value.present} onChange={e=>patchPerson({present:e.target.checked})}/>{tr("present")}</label>
   </>:<>
    <label>{tr("rumorTitle")}<input required maxLength={120} value={draft.value.title} onChange={e=>patchRumor({title:e.target.value})}/></label>
    <label>{tr("rumorText")}<textarea required rows={3} maxLength={600} value={draft.value.text} onChange={e=>patchRumor({text:e.target.value})}/></label>
    <label>{tr("rumorSource")}<input maxLength={120} value={draft.value.source} onChange={e=>patchRumor({source:e.target.value})}/></label>
    <label>{tr("rumorTruth")}<select value={draft.value.truth} onChange={e=>patchRumor({truth:e.target.value as Truth})}>{truths.map(v=><option key={v} value={v}>{tr("truth."+v)}</option>)}</select></label>
    <label>{tr("rumorSecret")}<textarea rows={3} maxLength={600} value={draft.value.secret} onChange={e=>patchRumor({secret:e.target.value})}/></label>
    <label className="tavern-check"><input type="checkbox" checked={draft.value.shared} disabled={!draft.value.shared&&otherShared>=MAX_PUBLIC_RUMORS} onChange={e=>patchRumor({shared:e.target.checked})}/>{tr("shareRumor")}</label>
    <p>{tr("shareLimit")}</p><p>{tr("shareHelp")}</p>
   </>}
  </div><footer className="tgm-dialog__footer"><button type="button" disabled={busy} onClick={()=>setDraft(null)}>{tr("cancel")}</button><button type="submit" disabled={busy||(draft.kind==="person"?!draft.value.name.trim():!draft.value.title.trim()||!draft.value.text.trim())}>{tr("save")}</button></footer></form></ModalDialog>:null}
  {confirm?<ModalDialog label={tr("delete")} onClose={()=>{if(!busy)setConfirm(null);}}><div className="tgm-dialog__body"><p>{tr("lifeDelete")}</p></div><footer className="tgm-dialog__footer"><button type="button" disabled={busy} onClick={()=>setConfirm(null)}>{tr("cancel")}</button><button type="button" disabled={busy} onClick={()=>{const c=confirm;void run(x=>c.kind==="person"?{...x,people:x.people.filter(p=>p.id!==c.id)}:{...x,rumors:x.rumors.filter(r=>r.id!==c.id)}).then(ok=>{if(ok)setConfirm(null);});}}>{tr("delete")}</button></footer></ModalDialog>:null}
 </>;
}
