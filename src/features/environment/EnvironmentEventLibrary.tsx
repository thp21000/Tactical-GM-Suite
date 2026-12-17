import {useEffect,useRef,useState} from "react";
import {useI18n} from "../../i18n";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {eventLibraryKey,emptyEventLibrary,parseEventLibrary,mergeEventLibraries,MAX_PERSONAL_EVENTS,MAX_EVENT_LIBRARY_BYTES,type EventLibrary} from "./eventLibraryModel";
import {validateEventSteps} from "./eventPresets";
import type {EventStep} from "./environmentFxModel";
export function EnvironmentEventLibrary({room,steps,busy,onLoad}:{room:string;steps:EventStep[];busy:boolean;onLoad:(steps:EventStep[])=>void}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.events."+key),key=eventLibraryKey(room);
 const [library,setLibrary]=useState<EventLibrary>(emptyEventLibrary),[ready,setReady]=useState(false),[selected,setSelected]=useState(""),[name,setName]=useState(""),[status,setStatus]=useState("");
 const input=useRef<HTMLInputElement>(null),generation=useRef(0);
 const read=()=>{const raw=localStorage.getItem(key);return raw===null?emptyEventLibrary():parseEventLibrary(JSON.parse(raw));};
 useEffect(()=>{const ticket=++generation.current;setSelected("");setName("");setStatus("");
  const refresh=()=>{if(ticket!==generation.current)return;try{setLibrary(read());setReady(true);}catch{setReady(false);setStatus("error");}};
  refresh();const storage=(e:StorageEvent)=>{if(e.key===null||e.key===key)refresh();};
  window.addEventListener("storage",storage);return()=>{generation.current++;window.removeEventListener("storage",storage);};
 },[key]);
 const write=(next:EventLibrary)=>{
  try{const checked=parseEventLibrary(next);if(JSON.stringify(read())!==JSON.stringify(library))throw Error("conflict");localStorage.setItem(key,JSON.stringify(checked));setLibrary(checked);setStatus("saved");return true;}
  catch{setStatus("error");return false;}
 };
 const chosen=library.presets.find(p=>p.id===selected),valid=validateEventSteps(steps);
 const save=()=>{if(!valid||!name.trim())return;const p={id:crypto.randomUUID(),name:name.trim(),steps:valid};if(write({...library,presets:[...library.presets,p]}))setSelected(p.id);};
 const replace=()=>{if(!chosen||!valid||!name.trim()||!window.confirm(tr("replacePersonal")))return;write({...library,presets:library.presets.map(p=>p.id===chosen.id?{...p,name:name.trim(),steps:valid}:p)});};
 const remove=()=>{if(chosen&&window.confirm(tr("deletePersonal"))&&write({...library,presets:library.presets.filter(p=>p.id!==chosen.id)})){setSelected("");setName("");}};
 const download=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(library,null,2)],{type:"application/json"})),a=document.createElement("a");a.href=url;a.download="tgm-environment-events.json";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const upload=async(file:File)=>{const ticket=generation.current;try{if(file.size>MAX_EVENT_LIBRARY_BYTES)throw Error("size");const incoming=parseEventLibrary(JSON.parse(await file.text()));if(ticket!==generation.current||!window.confirm(tr("importConfirm")))return;write(mergeEventLibraries(library,incoming,()=>crypto.randomUUID()));}catch{if(ticket===generation.current)setStatus("error");}};
 return <EnvironmentDisclosure label={tr("libraryTitle")}>
  <small>{tr("libraryHelp")}</small>
  <label>{tr("personal")} <select value={selected} disabled={busy||!ready} onChange={e=>{setSelected(e.target.value);const p=library.presets.find(p=>p.id===e.target.value);if(p){setName(p.name);onLoad(p.steps.map(s=>({...s})));}}}><option value="">{tr("choose")}</option>{library.presets.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
  <label>{tr("name")} <input maxLength={80} value={name} disabled={busy||!ready} onChange={e=>setName(e.target.value)}/></label>
  <div className="core-ws-actions"><button type="button" disabled={busy||!ready||!valid||!name.trim()||library.presets.length>=MAX_PERSONAL_EVENTS} onClick={save}>{tr("saveNew")}</button><button type="button" disabled={busy||!ready||!chosen||!valid||!name.trim()} onClick={replace}>{tr("replace")}</button><button type="button" disabled={busy||!ready||!chosen} onClick={remove}>{tr("delete")}</button></div>
  <small>{library.presets.length}/{MAX_PERSONAL_EVENTS}</small>
  <div className="core-ws-actions"><button type="button" disabled={busy||!ready} onClick={download}>{tr("export")}</button><button type="button" disabled={busy||!ready} onClick={()=>input.current?.click()}>{tr("import")}</button><input ref={input} hidden type="file" accept=".json,application/json" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void upload(f);}}/></div>
  {status&&<p role="status">{tr(status)}</p>}
 </EnvironmentDisclosure>;
}
