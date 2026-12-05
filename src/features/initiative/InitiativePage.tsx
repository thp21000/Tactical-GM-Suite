import {useState} from "react";
import {Plus,ArrowDownWideNarrow,RotateCcw,Search,X,ListOrdered} from "lucide-react";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {useI18n} from "../../i18n";
import {useRememberedFlag,useRememberedText} from "../../shared/hooks/useRememberedUi";
import {useInitiativeState} from "./hooks/useInitiativeState";
import {canStep,visibleParticipants} from "./services/initiativeEncounter";
import {InitiativeRoundControls} from "./components/InitiativeRoundControls";
import {InitiativeParticipantCard} from "./components/InitiativeParticipantCard";
import {InitiativeParticipantForm} from "./components/InitiativeParticipantForm";
import "../../shared/styles/coreWorkspace.css";
import "./initiativeWorkspace.css";

export function InitiativePage({obr}:{obr:ObrReadyState}){
 const {t}=useI18n();
 const tr=(key:string)=>t("initiative."+key);
 const state=useInitiativeState(obr);
 const {encounter,isGm,busy,loaded,error}=state;
 const [form,setForm]=useRememberedFlag("initiative/add-form",false);
 const [search,setSearch]=useRememberedText("initiative/search");
 const [reset,setReset]=useState(false);
 const ready=loaded&&state.roleKnown;
 const displayed=ready?visibleParticipants(encounter,isGm):[];
 const normalize=(s:string)=>s.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase();
 const filtered=displayed.filter(p=>normalize(p.name).includes(normalize(search.trim())));
 const current=ready?state.activeParticipant:undefined;
 const hidden=!!current&&!isGm&&current.isHiddenFromPlayers;
 const activeName=hidden?tr("hiddenTurn"):current?.name??tr("noActive");
 return <div className="core-ws init-ws">
   <header className="core-ws-heading"><div><h1>{tr("title")}</h1><p>{tr("subtitle")}</p></div><ListOrdered size={22} aria-hidden="true"/></header>
   {error?<div className="core-ws-surface init-error" role="alert"><strong>{tr("error")}</strong><p>{error}</p><button type="button" disabled={busy} onClick={state.retry}>{tr("retry")}</button></div>:null}
   {!ready?<p role="status">{tr("loading")}</p>:<>
     <InitiativeRoundControls round={encounter.round} activeName={activeName} hasActive={!!current} isGm={isGm} busy={busy} canNext={canStep(encounter,1)} canPrevious={canStep(encounter,-1)} onNextTurn={state.goToNextTurn} onPreviousTurn={state.goToPreviousTurn}/>
     {isGm?<section className="init-toolbar">
       <button type="button" aria-expanded={form} disabled={busy} onClick={()=>{setForm(v=>!v);setReset(false);}}><Plus size={16}/>{tr("add")}</button>
       <button type="button" disabled={busy||encounter.participants.length<2} onClick={()=>void state.sortParticipants()}><ArrowDownWideNarrow size={16}/>{tr("sort")}</button>
       <button type="button" className="init-danger" disabled={busy||!encounter.participants.length} onClick={()=>setReset(v=>!v)} aria-expanded={reset}><RotateCcw size={15}/>{tr("new")}</button>
     </section>:<p>{tr("playerInfo")}</p>}
     {isGm&&reset?<section className="core-ws-surface init-confirm"><p>{tr("confirmNew")}</p><div><button type="button" className="init-danger" disabled={busy} onClick={()=>void state.resetEncounter().then(ok=>{if(ok){setReset(false);setForm(false);}})}>{tr("confirm")}</button><button type="button" onClick={()=>setReset(false)}>{tr("cancel")}</button></div></section>:null}
     {isGm&&form?<section className="core-ws-surface"><h2>{tr("formAdd")}</h2><InitiativeParticipantForm busy={busy} onCancel={()=>setForm(false)} onSubmit={async input=>{if(await state.addParticipant(input))setForm(false);}}/></section>:null}
     <section className="core-ws-section">
       <div className="init-list-heading"><h2>{tr("participants")}</h2><span className="core-ws-meta">{busy?tr("saving"):!obr.isAvailable?tr("local"):!isGm?tr("readonly"):""}</span></div>
       {displayed.length>0?<div className="init-search"><Search size={16}/><input aria-label={tr("search")} placeholder={tr("search")} value={search} onChange={e=>setSearch(e.target.value)}/>{search?<button type="button" aria-label={tr("cancel")} onClick={()=>setSearch("")}><X size={15}/></button>:null}</div>:null}
       {!displayed.length?<div className="core-ws-surface"><strong>{tr(isGm?"empty":"emptyPlayer")}</strong>{isGm?<p>{tr("emptyHelp")}</p>:null}</div>:!filtered.length?<p>{tr("noResults")}</p>:<div className="init-list">
         {filtered.map(p=><InitiativeParticipantCard key={p.id} participant={p} isCurrentTurn={p.id===current?.id} isGm={isGm} busy={busy} onRemove={state.removeParticipant} onToggleActive={state.toggleActive} onToggleDefeated={state.toggleDefeated} onToggleHidden={state.toggleHidden} onUpdate={state.updateParticipant}/>)}
       </div>}
     </section>
   </>}
 </div>;
}
