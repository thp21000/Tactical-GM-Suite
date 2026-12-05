import {useState} from "react";
import {Users,Pause,Play} from "lucide-react";
import {useI18n} from "../../../i18n";
import type {InitiativeParticipant} from "../initiativeTypes";
type Props={name:string;members:InitiativeParticipant[];isGm:boolean;busy:boolean;onScore:(id:string,value:number)=>Promise<boolean>;onToggle:(id:string,active:boolean)=>Promise<boolean>};
export function InitiativeGroupHeader({name,members,isGm,busy,onScore,onToggle}:Props){
 const {t}=useI18n();
 const p=members[0],active=members.some(m=>m.isActive);
 const [draft,setDraft]=useState<string|null>(null);
 function commit(){if(draft===null)return;const value=Number(draft);setDraft(null);if(draft.trim()&&Number.isFinite(value)&&value!==p.initiative&&!busy)void onScore(p.id,value);}
 return <header className="init-group-header">
  {isGm?<input className="init-score init-score-input" type="number" step="any" value={draft??String(p.initiative)} disabled={busy} aria-label={t("initiative.score")+" "+name} onFocus={e=>e.target.select()} onChange={e=>setDraft(e.target.value)} onBlur={commit} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.currentTarget.blur();}else if(e.key==="Escape"){e.preventDefault();setDraft(null);}}}/>:<span className="init-score">{p.initiative}</span>}
  <Users size={17}/><strong title={name}>{name}</strong><small>{members.length}</small>
  {isGm&&p.groupId?<button type="button" disabled={busy} onClick={()=>void onToggle(p.groupId!,!active)}>{active?<Pause size={13}/>:<Play size={13}/>} {t(active?"initiative.pause":"initiative.resume")}</button>:null}
 </header>;
}
