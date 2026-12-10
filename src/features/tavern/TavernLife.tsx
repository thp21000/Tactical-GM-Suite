import {contextualRumor} from "./generators/narrativeGenerator";
import {TavernRumorFields} from "./TavernNarrativeFields";
import {TavernNpcList} from "./TavernNpcList";
import {TavernQuestRegister} from "./TavernQuestRegister";
import {matchesTavernSearch} from "./tavernDashboardModel";

import type {Tavern} from "./tavernModel";
import {lazy,Suspense,useEffect,useRef,useState} from "react";
const TavernGames=lazy(()=>import("./TavernGames").then(m=>({default:m.TavernGames})));
const TavernEvents=lazy(()=>import("./TavernEvents").then(m=>({default:m.TavernEvents})));
import {Users,MessageCircle,Dices,Plus,Edit3,Trash2} from "lucide-react";
import {useI18n} from "../../i18n";
import {SectionTabs} from "../../shared/components/SectionTabs";
import {ModalDialog} from "../../shared/components/ModalDialog";
import {crowds,emptyLife,emptyLifeRegister,createRumor,lifeStorageKey,MAX_RUMORS,MAX_PUBLIC_RUMORS,MAX_LIFE_ENTRIES,type Crowd,type TavernRumor,type TavernLifeEntry,type LifeRegister} from "./tavernLifeModel";
import {tavernActiveKey} from "./tavernDialogueModel";
import {readLifeRegister,modifyLife,LIFE_EVENT} from "./tavernLifeStorage";

type Draft={kind:"rumor";value:TavernRumor;base?:TavernRumor};

export function TavernLife({roomId,available,tavern,section="people"}:{roomId:string;available:boolean;tavern:Tavern;section?:"people"|"intrigue"|"activities"}){
 const tavernId=tavern.id;
 const {t,language}=useI18n(),tr=(key:string)=>t("tavern."+key);
 const [reg,setReg]=useState<LifeRegister>(emptyLifeRegister),[loaded,setLoaded]=useState(false),[tab,setTab]=useState<"rumors"|"quests"|"events">("rumors"),[search,setSearch]=useState("");
 const [draft,setDraft]=useState<Draft|null>(null),[confirm,setConfirm]=useState<{kind:Draft["kind"];id:string}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[saved,setSaved]=useState(false);
 const live=useRef(false),lock=useRef(false);
 useEffect(()=>{
  live.current=true;
  const refresh=()=>{try{setReg(readLifeRegister(roomId));setLoaded(true);}catch{setLoaded(false);setError("invalid");}};
  refresh();
  const storage=(e:StorageEvent)=>{if(e.key===null||e.key===lifeStorageKey(roomId))refresh();};
  window.addEventListener("storage",storage);window.addEventListener(LIFE_EVENT,refresh);
  return()=>{live.current=false;window.removeEventListener("storage",storage);window.removeEventListener(LIFE_EVENT,refresh);};
 },[roomId]);
 const entry=reg.establishments.find(e=>e.tavernId===tavernId)??emptyLife(tavernId);
 const total=reg.establishments.reduce((n,e)=>n+e.people.length+e.rumors.length,0);
 const run=async(change:(entry:TavernLifeEntry)=>TavernLifeEntry)=>{
  if(lock.current||!loaded)return false;
  lock.current=true;setBusy(true);setError("");setSaved(false);
  try{const next=await modifyLife(roomId,tavernId,available,()=>live.current&&localStorage.getItem(tavernActiveKey(roomId))===tavernId,change);if(live.current){setReg(next);setSaved(true);}return true;}
  catch(e){if(live.current)setError(e instanceof Error&&["wizardConflict","eventCondition"].includes(e.message)?e.message:"lifeLimit");return false;}
  finally{lock.current=false;if(live.current)setBusy(false);}
 };
 const patchRumor=(patch:Partial<TavernRumor>)=>setDraft(d=>d?.kind==="rumor"?{...d,value:{...d.value,...patch}}:d);
 const save=()=>{
  if(!draft)return;const d=draft;
  void run(e=>{if(JSON.stringify(e.rumors.find(r=>r.id===d.value.id))!==JSON.stringify(d.base))throw Error("wizardConflict");return {...e,rumors:d.base?e.rumors.map(r=>r.id===d.value.id?d.value:r):[...e.rumors,d.value]};}).then(ok=>{if(ok)setDraft(null);});
 };
 const visibleRumors=entry.rumors.filter(r=>matchesTavernSearch(search,[r.title,r.text,r.reference??"",entry.people.find(p=>p.id===r.personId)?.name??""]));
 const canRumor=total<MAX_LIFE_ENTRIES&&entry.rumors.length<MAX_RUMORS;
 const otherShared=entry.rumors.filter(r=>r.shared&&(draft?.kind!=="rumor"||r.id!==draft.value.id)).length;
 return <>
  {section==="people"?<section className="core-ws-surface"><h2><Users size={16}/> {tr("people")}</h2><p>{tr("privateLife")}</p>
   <label>{tr("crowd")}<select disabled={!loaded||busy} value={entry.crowd} onChange={e=>{const crowd=e.target.value as Crowd;void run(x=>({...x,crowd}));}}>{crowds.map(c=><option key={c} value={c}>{tr("crowd."+c)}</option>)}</select></label>
   <p>{t("tavern.peopleCount",{count:entry.people.filter(p=>p.present).length})}</p>
  </section>:null}
  {error?<p role="alert" className="core-ws-error">{tr(error)}</p>:null}{saved?<p role="status">{tr("saved")}</p>:null}
  {loaded?<>{section==="intrigue"?<SectionTabs<"rumors"|"quests"|"events"> label={tr("intrigue")} value={tab} onChange={setTab} items={[{id:"rumors",label:tr("rumors"),icon:<MessageCircle size={15}/>},{id:"quests",label:tr("quests")},{id:"events",label:tr("events"),icon:<Dices size={15}/>} ]}/>:null}
  <Suspense fallback={<p role="status">{tr("loading")}</p>}>{section==="people"?<TavernNpcList tavern={tavern} roomId={roomId} available={available} entry={entry} busy={busy} run={run} managePresence/>:section==="activities"?<TavernGames style={{theme:tavern.appearance?.theme??"rustic",standing:tavern.standing}} key={tavernId} roomId={roomId} available={available} tavernId={tavernId} entry={entry} roomCount={reg.establishments.reduce((n,e)=>n+(e.contests?.length??0),0)} busy={busy} run={run}/>:tab==="quests"?<TavernQuestRegister tavern={tavern} entry={entry} busy={busy} run={run}/>:tab==="rumors"?<section className="core-ws-surface"><p>{tr("shareHelp")}</p><p>{entry.rumors.filter(r=>r.shared).length} / {MAX_PUBLIC_RUMORS} · {tr("markedPublic")}</p>
   <div className="core-ws-actions"><button type="button" disabled={busy||!canRumor} onClick={()=>setDraft({kind:"rumor",value:createRumor(tr("newRumor"))})}><Plus size={14}/>{tr("addRumor")}</button><button type="button" disabled={busy||!canRumor} onClick={()=>setDraft({kind:"rumor",value:contextualRumor(tavern,language)})}><Dices size={14}/>{tr("generateRumor")}</button></div>
   <label>{tr("searchRumors")}<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="tavern-life-list">{visibleRumors.length?visibleRumors.map(r=><article className="tavern-life-card" key={r.id}><div className="core-ws-line"><strong>{r.title}</strong><small>{tr(r.shared?"markedPublic":"privateRumor")}</small></div><p>{r.text}</p>{r.personId?<small>{entry.people.find(p=>p.id===r.personId)?.name}</small>:null}<div className="tavern-life-private"><strong>{tr("truth."+r.truth)}</strong>{r.secret?<p>{r.secret}</p>:null}</div><div className="core-ws-actions"><button type="button" disabled={busy} onClick={()=>setDraft({kind:"rumor",value:{...r},base:r})}><Edit3 size={14}/>{tr("edit")}</button><button type="button" disabled={busy} onClick={()=>setConfirm({kind:"rumor",id:r.id})}><Trash2 size={14}/>{tr("delete")}</button></div></article>):<p>{tr("noRumors")}</p>}</div>
  </section>:<TavernEvents key={tavernId} roomId={roomId} tavern={tavern} entry={entry} roomCount={reg.establishments.reduce((n,e)=>n+(e.events?.length??0),0)} busy={busy} run={run}/>}</Suspense></>:null}
  {draft?<ModalDialog label={tr("rumors")} onClose={()=>{if(!busy)setDraft(null);}}><form className="tavern-edit-form" onSubmit={e=>{e.preventDefault();save();}}><div className="tgm-dialog__body tavern-form">
   {error?<p role="alert" className="core-ws-error">{tr(error)}</p>:null}
    <TavernRumorFields value={draft.value} tavern={tavern} onPatch={patchRumor} otherShared={otherShared} people={entry.people} allowLink/>
    <p>{tr("shareLimit")}</p><p>{tr("shareHelp")}</p>
  </div><footer className="tgm-dialog__footer"><button type="button" disabled={busy} onClick={()=>setDraft(null)}>{tr("cancel")}</button><button type="submit" disabled={busy||(!draft.value.title.trim()||!draft.value.text.trim())}>{tr("save")}</button></footer></form></ModalDialog>:null}
  {confirm?<ModalDialog label={tr("delete")} onClose={()=>{if(!busy)setConfirm(null);}}><div className="tgm-dialog__body"><p>{tr("lifeDelete")}</p></div><footer className="tgm-dialog__footer"><button type="button" disabled={busy} onClick={()=>setConfirm(null)}>{tr("cancel")}</button><button type="button" disabled={busy} onClick={()=>{const c=confirm;void run(x=>({...x,rumors:x.rumors.filter(r=>r.id!==c.id)})).then(ok=>{if(ok)setConfirm(null);});}}>{tr("delete")}</button></footer></ModalDialog>:null}
 </>;
}
