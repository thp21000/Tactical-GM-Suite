import {DisclosureChevron} from "../../../shared/components/DisclosureFrame";
import {getSystemStatConditionDefinitions} from "../../stats/services/statConditionCatalog";
import {useAppPreferences} from "../../../core/preferences/AppPreferencesProvider";
import {useState,type ReactNode} from "react";
import {EyeOff,Skull,Pause,Play,Pencil,Link2,User,Users,Swords,TriangleAlert,Box,Eye,Cat,Footprints,Package} from "lucide-react";
import type {InitiativeParticipant,InitiativeParticipantInput} from "../initiativeTypes";
import type {StatTokenCondition} from "../../stats/statTypes";
import type {ParticipantVitals} from "../services/initiativeHealth";
import {getConditionAssetUrl} from "../../stats/services/statConditionAssets";
import {useI18n} from "../../../i18n";
import {useRememberedFlag} from "../../../shared/hooks/useRememberedUi";
import {uiEntityKey} from "../../../core/storage/uiMemory";
import {InitiativeParticipantForm} from "./InitiativeParticipantForm";
type Action=(id:string)=>Promise<boolean>;
type Props={reachResults?:ReactNode;grouped?:boolean;participant:InitiativeParticipant;isCurrentTurn:boolean;isGm:boolean;busy:boolean;conditions:StatTokenCondition[];vitals:ParticipantVitals;onToggleActive:Action;onToggleHidden:Action;onUpdate:(id:string,input:InitiativeParticipantInput)=>Promise<boolean>;onUpdateInitiative:(id:string,value:number)=>Promise<boolean>};
const icons={pc:User,npc:Users,enemy:Swords,mount:Footprints,object:Package,trap:TriangleAlert,familiar:Cat,other:Box,creature:Swords,hazard:TriangleAlert,unknown:Box};
export function InitiativeParticipantCard({reachResults,grouped=false,participant:p,isCurrentTurn,isGm,busy,conditions,vitals,onToggleActive,onToggleHidden,onUpdate,onUpdateInitiative}:Props){
 const {gameSystem}=useAppPreferences();
 const {t}=useI18n();const tr=(key:string)=>t("initiative."+key);
 const [open,setOpen]=useRememberedFlag(uiEntityKey("initiative/participant",p.id),false);
 const [editing,setEditing]=useState(false);
 const Icon=icons[p.type]??Box;
 const [scoreDraft,setScoreDraft]=useState<string|null>(null);
 async function commitScore(){
   if(scoreDraft===null)return;
   const value=Number(scoreDraft);
   setScoreDraft(null);
   if(!busy&&scoreDraft.trim()&&Number.isFinite(value)&&value!==p.initiative)await onUpdateInitiative(p.id,value);
 }
 const summary=vitals.kind==="exact"&&(vitals.ac!==undefined||vitals.hp||vitals.tempHp!==undefined)?<span className="init-vitals">
      {vitals.ac!==undefined?<span><strong>{tr("ac")}</strong> {vitals.ac}</span>:null}
      {vitals.hp?<span><strong>{tr("hp")}</strong> {vitals.hp.current}/{vitals.hp.max}</span>:null}
      {vitals.tempHp!==undefined?<span><strong>{tr("tempHp")}</strong> {vitals.tempHp}</span>:null}
   </span>:vitals.kind==="qualitative"&&vitals.health?<span className="init-vitals"><span className="init-health-state" data-health={vitals.health}>{tr("health."+vitals.health)}</span></span>:null;
 return <article className="init-participant" data-current={isCurrentTurn} data-inactive={!p.isActive||p.isDefeated}>
   <div className="init-row">
     {grouped?null:isGm?<input className="init-score init-score-input" type="number" step="any" inputMode="decimal" aria-label={tr("score")+" "+p.name} title={tr("score")} disabled={busy} value={scoreDraft??String(p.initiative)} onFocus={e=>e.target.select()} onChange={e=>setScoreDraft(e.target.value)} onBlur={()=>void commitScore()} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.currentTarget.blur();}else if(e.key==="Escape"){e.preventDefault();setScoreDraft(null);}}}/>:<span className="init-score" title={tr("score")}>{p.initiative}</span>}
     <span className="init-type" data-type={p.type}><Icon size={18}/></span>
     <button type="button" className="init-identity" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>
       <span className="init-name" title={p.name}><strong>{p.name}</strong><small>{tr("type_"+p.type)}{p.sourceItemId?<Link2 size={11} aria-label={tr("linked")}/>:null}{isCurrentTurn?<span className="init-current-label">{tr("active")}</span>:null}</small></span>{summary}<DisclosureChevron className="init-chevron"/>
     </button>
     {isGm?<button type="button" className="init-icon" disabled={busy} title={tr("edit")} aria-label={tr("edit")+" "+p.name} onClick={()=>{setOpen(true);setEditing(v=>!v);}}><Pencil size={15}/></button>:null}
   </div>
   {!p.isActive||(p.isDefeated&&vitals.kind==="exact")||p.isHiddenFromPlayers||conditions.length||(gameSystem==="DND5E"&&!p.isDefeated&&vitals.kind==="exact"&&vitals.hp?.current===0)?<div className="init-tags">
      {!p.isActive?<span><Pause size={11}/>{tr("inactive")}</span>:null}{p.isDefeated&&vitals.kind==="exact"?<span className="init-red"><Skull size={12}/>{tr("defeated")}</span>:null}{gameSystem==="DND5E"&&!p.isDefeated&&vitals.kind==="exact"&&vitals.hp?.current===0?<span>{tr("dndAtZero")}</span>:null}{p.isHiddenFromPlayers&&isGm?<span><EyeOff size={12}/>{tr("hidden")}</span>:null}{conditions.map(c=>{const src=getConditionAssetUrl(c);const label=(getSystemStatConditionDefinitions(gameSystem,t).find(def=>def.id===c.conditionId)?.label??c.label)+(c.value!==undefined?" "+c.value:"");return <span key={c.id} title={label}>{src?<img src={src} alt="" className="init-condition-icon"/>:null}{label}</span>;})}
   </div>:null}
   {isCurrentTurn?reachResults:null}
   {open?<div className="init-details">
     {isGm&&p.notes?<p>{p.notes}</p>:null}
     {isGm?<div className="init-actions">
       <button type="button" disabled={busy} onClick={()=>void onToggleActive(p.id)}>{p.isActive?<Pause size={14}/>:<Play size={14}/>} {tr(p.isActive?"pause":"resume")}</button>
       <button type="button" disabled={busy} onClick={()=>void onToggleHidden(p.id)}>{p.isHiddenFromPlayers?<Eye size={14}/>:<EyeOff size={14}/>} {tr(p.isHiddenFromPlayers?"show":"hide")}</button>
     </div>:null}
     {isGm&&editing?<InitiativeParticipantForm participant={p} busy={busy} onCancel={()=>setEditing(false)} onSubmit={async input=>{if(await onUpdate(p.id,input))setEditing(false);}}/>:null}
   </div>:null}
 </article>;
}
