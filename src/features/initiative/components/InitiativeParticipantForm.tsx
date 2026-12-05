import {useState,type FormEvent} from "react";
import type {InitiativeParticipant,InitiativeParticipantInput,InitiativeParticipantType} from "../initiativeTypes";
import {participantTypes} from "../services/initiativeEncounter";
import {useI18n} from "../../../i18n";
type Props={participant?:InitiativeParticipant;busy?:boolean;onCancel?:()=>void;onSubmit:(input:InitiativeParticipantInput)=>Promise<void>};
export function InitiativeParticipantForm({participant:p,busy=false,onCancel,onSubmit}:Props){
 const {t}=useI18n();const tr=(key:string)=>t("initiative."+key);
 const [name,setName]=useState(p?.name??""),[type,setType]=useState<InitiativeParticipantType>(p?.type??"unknown");
 const [score,setScore]=useState(String(p?.initiative??0)),[tie,setTie]=useState(p?.tieBreaker===undefined?"":String(p.tieBreaker));
 const [conditions,setConditions]=useState(p?.conditions.join(", ")??""),[notes,setNotes]=useState(p?.notes??"");
 const [invalid,setInvalid]=useState(false);
 function submit(e:FormEvent<HTMLFormElement>){
   e.preventDefault();
   const initiative=Number(score),tieBreaker=tie.trim()===""?undefined:Number(tie);
   if(busy)return;
   if(!name.trim()||!score.trim()||!Number.isFinite(initiative)||(tieBreaker!==undefined&&!Number.isFinite(tieBreaker))){setInvalid(true);return;}
   setInvalid(false);
   void onSubmit({name,type,initiative,tieBreaker,conditions:conditions.split(",").map(x=>x.trim()).filter(Boolean),notes,sourceItemId:p?.sourceItemId});
 }
 return <form className="init-form" onSubmit={submit}>
   <label>{tr("name")}<input required value={name} onChange={e=>setName(e.target.value)} maxLength={150}/></label>
   <label>{tr("type")}<select value={type} onChange={e=>setType(e.target.value as InitiativeParticipantType)}>{participantTypes.map(type=><option key={type} value={type}>{tr("type_"+type)}</option>)}</select></label>
   <label>{tr("score")}<input type="number" step="any" required value={score} onChange={e=>setScore(e.target.value)}/></label>
   <label>{tr("tie")}<input type="number" step="any" value={tie} onChange={e=>setTie(e.target.value)}/></label>
   <label className="init-wide">{tr("conditions")}<input value={conditions} onChange={e=>setConditions(e.target.value)}/></label>
   <label className="init-wide">{tr("notes")}<textarea rows={2} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
   {invalid?<p className="init-wide init-red" role="alert">{tr("invalid")}</p>:null}
   <div className="init-wide init-form-actions"><button type="submit" className="init-primary" disabled={busy}>{tr(p?"save":"add")}</button>{onCancel?<button type="button" disabled={busy} onClick={onCancel}>{tr("cancel")}</button>:null}</div>
 </form>;
}
