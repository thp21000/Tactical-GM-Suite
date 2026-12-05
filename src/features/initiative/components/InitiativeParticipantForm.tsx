import {useState,type FormEvent} from "react";
import type {InitiativeParticipant,InitiativeParticipantInput} from "../initiativeTypes";
import {useI18n} from "../../../i18n";
type Props={participant?:InitiativeParticipant;busy?:boolean;onCancel?:()=>void;onSubmit:(input:InitiativeParticipantInput)=>Promise<void>};
export function InitiativeParticipantForm({participant:p,busy=false,onCancel,onSubmit}:Props){
 const {t}=useI18n();const tr=(key:string)=>t("initiative."+key);
 const [name,setName]=useState(p?.name??"");
 const [notes,setNotes]=useState(p?.notes??"");
 const [invalid,setInvalid]=useState(false);
 function submit(e:FormEvent<HTMLFormElement>){
   e.preventDefault();
   if(busy)return;
   if(!name.trim()){setInvalid(true);return;}
   setInvalid(false);
   void onSubmit({name,type:p?.type??"other",initiative:p?.initiative??0,conditions:p?.conditions??[],notes,sourceItemId:p?.sourceItemId});
 }
 return <form className="init-form" onSubmit={submit}>
   <label className="init-wide">{tr("name")}<input required value={name} onChange={e=>setName(e.target.value)} maxLength={150}/></label>
   <label className="init-wide">{tr("notes")}<textarea rows={2} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
   {invalid?<p className="init-wide init-red" role="alert">{tr("invalid")}</p>:null}
   <div className="init-wide init-form-actions"><button type="submit" className="init-primary" disabled={busy}>{tr(p?"save":"add")}</button>{onCancel?<button type="button" disabled={busy} onClick={onCancel}>{tr("cancel")}</button>:null}</div>
 </form>;
}
