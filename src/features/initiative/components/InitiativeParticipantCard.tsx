import {useState} from "react";
import {ChevronDown,EyeOff,Skull,Pause,Play,Pencil,Trash2,Link2,User,Users,Swords,TriangleAlert,Box,Eye} from "lucide-react";
import type {InitiativeParticipant,InitiativeParticipantInput} from "../initiativeTypes";
import {useI18n} from "../../../i18n";
import {useRememberedFlag} from "../../../shared/hooks/useRememberedUi";
import {uiEntityKey} from "../../../core/storage/uiMemory";
import {InitiativeParticipantForm} from "./InitiativeParticipantForm";
type Action=(id:string)=>Promise<boolean>;
type Props={participant:InitiativeParticipant;isCurrentTurn:boolean;isGm:boolean;busy:boolean;onRemove:Action;onToggleActive:Action;onToggleDefeated:Action;onToggleHidden:Action;onUpdate:(id:string,input:InitiativeParticipantInput)=>Promise<boolean>};
const icons={pc:User,npc:Users,creature:Swords,hazard:TriangleAlert,unknown:Box};
export function InitiativeParticipantCard({participant:p,isCurrentTurn,isGm,busy,onRemove,onToggleActive,onToggleDefeated,onToggleHidden,onUpdate}:Props){
 const {t}=useI18n();const tr=(key:string)=>t("initiative."+key);
 const [open,setOpen]=useRememberedFlag(uiEntityKey("initiative/participant",p.id),false);
 const [editing,setEditing]=useState(false),[confirm,setConfirm]=useState(false);
 const Icon=icons[p.type]??Box;
 return <article className="init-participant" data-current={isCurrentTurn} data-inactive={!p.isActive||p.isDefeated}>
   <div className="init-row">
     <span className="init-score" title={tr("score")}>{p.initiative}</span>
     <span className="init-type" data-type={p.type}><Icon size={18}/></span>
     <button type="button" className="init-identity" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>
       <span><strong>{p.name}</strong><small>{tr("type_"+p.type)}{p.sourceItemId?<Link2 size={11} aria-label={tr("linked")}/>:null}{isCurrentTurn?<span className="init-current-label">{tr("active")}</span>:null}</small></span><ChevronDown size={16} className={open?"init-chevron open":"init-chevron"}/>
     </button>
     {isGm?<button type="button" className="init-icon" disabled={busy} title={tr("edit")} aria-label={tr("edit")+" "+p.name} onClick={()=>{setOpen(true);setEditing(v=>!v);setConfirm(false);}}><Pencil size={15}/></button>:null}
   </div>
   {!p.isActive||p.isDefeated||p.isHiddenFromPlayers||p.conditions.length?<div className="init-tags">
      {!p.isActive?<span><Pause size={11}/>{tr("inactive")}</span>:null}{p.isDefeated?<span className="init-red"><Skull size={12}/>{tr("defeated")}</span>:null}{p.isHiddenFromPlayers&&isGm?<span><EyeOff size={12}/>{tr("hidden")}</span>:null}{p.conditions.map(c=><span key={c}>{c}</span>)}
   </div>:null}
   {open?<div className="init-details">
     {p.tieBreaker!==undefined?<p>{tr("tie")} : {p.tieBreaker}</p>:null}
     {isGm&&p.notes?<p>{p.notes}</p>:null}
     {isGm?<div className="init-actions">
       <button type="button" disabled={busy} onClick={()=>void onToggleActive(p.id)}>{p.isActive?<Pause size={14}/>:<Play size={14}/>} {tr(p.isActive?"pause":"resume")}</button>
       <button type="button" disabled={busy} onClick={()=>void onToggleDefeated(p.id)}><Skull size={14}/>{tr(p.isDefeated?"restore":"defeat")}</button>
       <button type="button" disabled={busy} onClick={()=>void onToggleHidden(p.id)}>{p.isHiddenFromPlayers?<Eye size={14}/>:<EyeOff size={14}/>} {tr(p.isHiddenFromPlayers?"show":"hide")}</button>
       <button type="button" className="init-danger" disabled={busy} onClick={()=>setConfirm(v=>!v)}><Trash2 size={14}/>{tr("remove")}</button>
     </div>:null}
     {isGm&&confirm?<div className="init-confirm"><p>{tr("confirmRemove")}</p><div><button type="button" className="init-danger" disabled={busy} onClick={()=>void onRemove(p.id).then(ok=>{if(ok)setConfirm(false);})}>{tr("confirm")}</button><button type="button" onClick={()=>setConfirm(false)}>{tr("cancel")}</button></div></div>:null}
     {isGm&&editing?<InitiativeParticipantForm participant={p} busy={busy} onCancel={()=>setEditing(false)} onSubmit={async input=>{if(await onUpdate(p.id,input))setEditing(false);}}/>:null}
   </div>:null}
 </article>;
}
