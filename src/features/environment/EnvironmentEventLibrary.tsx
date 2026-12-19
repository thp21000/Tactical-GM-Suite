import {useEffect,useRef,useState} from "react";
import {Save,Plus,Trash2,Download,Upload} from "lucide-react";
import {useI18n} from "../../i18n";
import {useEnvironmentDraft} from "./EnvironmentDraftGuard";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {eventLibraryKey,emptyEventLibrary,parseEventLibrary,mergeEventLibraries,MAX_PERSONAL_EVENTS,MAX_EVENT_LIBRARY_BYTES,type EventLibrary} from "./eventLibraryModel";
import {validateEventSteps} from "./eventPresets";
import type {EventStep} from "./environmentFxModel";
export function EnvironmentEventLibrary({room,steps,busy,onLoad,onSaved}:{room:string;steps:EventStep[];busy:boolean;onLoad:(steps:EventStep[])=>boolean;onSaved:()=>void}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.events."+key),key=eventLibraryKey(room);
 const [library,setLibrary]=useState<EventLibrary>(emptyEventLibrary),[ready,setReady]=useState(false),[selected,setSelected]=useState(""),[name,setName]=useState(""),[status,setStatus]=useState("");
 const [importing,setImporting]=useState(false),[savedName,setSavedName]=useState("");
 const nameDirty=name!==savedName;
 useEnvironmentDraft(nameDirty,importing);
 const disabled=busy||importing||!ready;
 const input=useRef<HTMLInputElement>(null),generation=useRef(0);
 const read=()=>{const raw=localStorage.getItem(key);return raw===null?emptyEventLibrary():parseEventLibrary(JSON.parse(raw));};
 useEffect(()=>{const ticket=++generation.current;setSelected("");setName("");setSavedName("");setStatus("");
  const refresh=()=>{if(ticket!==generation.current)return;try{setLibrary(read());setReady(true);}catch{setReady(false);setStatus("error");}};
  refresh();const storage=(e:StorageEvent)=>{if(e.key===null||e.key===key)refresh();};
  window.addEventListener("storage",storage);return()=>{generation.current++;window.removeEventListener("storage",storage);};
 },[key]);
 const write=(next:EventLibrary)=>{
  try{const checked=parseEventLibrary(next);if(JSON.stringify(read())!==JSON.stringify(library))throw Error("conflict");localStorage.setItem(key,JSON.stringify(checked));setLibrary(checked);setStatus("saved");return true;}
  catch{setStatus("error");return false;}
 };
 const chosen=library.presets.find(p=>p.id===selected),valid=validateEventSteps(steps);
 const save=()=>{if(!valid||!name.trim())return;const p={id:crypto.randomUUID(),name:name.trim(),steps:valid};if(write({...library,presets:[...library.presets,p]})){setSelected(p.id);setName(p.name);setSavedName(p.name);onSaved();}};
 const replace=()=>{if(!chosen||!valid||!name.trim()||!window.confirm(tr("replacePersonal")))return;if(write({...library,presets:library.presets.map(p=>p.id===chosen.id?{...p,name:name.trim(),steps:valid}:p)})){setName(name.trim());setSavedName(name.trim());onSaved();}};
 const remove=()=>{if(chosen&&window.confirm(tr("deletePersonal"))&&write({...library,presets:library.presets.filter(p=>p.id!==chosen.id)})){setSelected("");setName("");setSavedName("");}};
 const download=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(library,null,2)],{type:"application/json"})),a=document.createElement("a");a.href=url;a.download="tgm-environment-events.json";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const upload=async(file:File)=>{if(disabled)return;const ticket=generation.current;setImporting(true);try{if(file.size>MAX_EVENT_LIBRARY_BYTES)throw Error("size");const incoming=parseEventLibrary(JSON.parse(await file.text()));if(ticket!==generation.current||!window.confirm(tr("importConfirm")))return;write(mergeEventLibraries(library,incoming,()=>crypto.randomUUID()));}catch{if(ticket===generation.current)setStatus("error");}finally{if(ticket===generation.current)setImporting(false);}};
 return <EnvironmentDisclosure label={tr("libraryTitle")+" · "+library.presets.length}>
  <label>{tr("personal")} <select value={selected} disabled={disabled} onChange={e=>{if(nameDirty&&!window.confirm(t("environment.ui.discardNavigation")))return;const p=library.presets.find(p=>p.id===e.target.value);if(p&&!onLoad(p.steps.map(s=>({...s}))))return;setSelected(e.target.value);setName(p?.name??"");setSavedName(p?.name??"");}}><option value="">{tr("choose")}</option>{library.presets.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
  <label>{tr("name")} <input maxLength={80} value={name} disabled={disabled} onChange={e=>setName(e.target.value)}/></label>
  <div className="core-ws-actions"><button className="env-primary" type="button" disabled={disabled||!valid||!name.trim()||library.presets.length>=MAX_PERSONAL_EVENTS} onClick={save}><Plus size={14} aria-hidden="true"/>{tr("saveNew")}</button>{chosen&&<><button type="button" disabled={disabled||!valid||!name.trim()} onClick={replace}><Save size={14} aria-hidden="true"/>{tr("replace")}</button><button type="button" disabled={disabled} onClick={remove}><Trash2 size={14} aria-hidden="true"/>{tr("delete")}</button></>}</div>
  <div className="core-ws-actions"><button type="button" disabled={disabled} onClick={download}><Download size={14} aria-hidden="true"/>{tr("export")}</button><button type="button" disabled={disabled} onClick={()=>input.current?.click()}><Upload size={14} aria-hidden="true"/>{tr("import")}</button><input ref={input} hidden type="file" accept=".json,application/json" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void upload(f);}}/></div>
  {status&&<p role="status">{tr(status)}</p>}
  <EnvironmentDisclosure label={t("environment.ui.details")}><small>{library.presets.length}/{MAX_PERSONAL_EVENTS}</small><small>{tr("libraryHelp")}</small></EnvironmentDisclosure>
 </EnvironmentDisclosure>;
}
