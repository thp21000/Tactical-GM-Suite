import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import {subscribeSceneReady,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {SUITE_PREFIX,jsonBytes} from "../../core/storage/roomBudget";
import {externalSceneKey,externalSceneBackup,parseExternalSceneBackup,externalSceneDeletePatch,externalSceneRestorePatch,sceneAnchorDigest} from "../../core/storage/externalSceneCleanup";
import {sceneMetadataEntries} from "./sceneMetadataModel";
type Entry=ReturnType<typeof sceneMetadataEntries>[number];
type Backup=ReturnType<typeof externalSceneBackup>;
const localKey=(room:string)=>SUITE_PREFIX+"external-scene-backup/"+room;
function downloadBackup(backup:Backup){
 const url=URL.createObjectURL(new Blob([JSON.stringify(backup,null,2)],{type:"application/json"}));
 const a=document.createElement("a");a.href=url;a.download="tgm-scene-metadata-"+Date.now()+".json";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function ExternalSceneCleanup({entries,disabled}:{entries:Entry[];disabled:boolean}){
 const {t,language}=useI18n(),tr=(key:string)=>t("environment.diagnostics.externalScene."+key),fmt=(n:number)=>new Intl.NumberFormat(language).format(n);
 const [rows,setRows]=useState(entries),[selected,setSelected]=useState<string[]>([]),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),[result,setResult]=useState<{before:number;after:number;changed:number}|null>(null);
 const [backup,setBackup]=useState<Backup|null>(null);
 const epoch=useRef(0),lock=useRef(false);
 useEffect(()=>{
  setRows(entries);setSelected([]);setBackup(null);setResult(null);setStatus("");
  const reset=()=>{epoch.current++;lock.current=false;setRows([]);setSelected([]);setBackup(null);setResult(null);setBusy(false);setStatus("");};
  const offScene=subscribeSceneReady(reset),offPlayer=subscribePlayerChange(p=>{if(p.role!=="GM")reset();});
  return()=>{epoch.current++;lock.current=false;offScene();offPlayer();};
 },[entries]);
 const external=rows.filter(x=>x.owner==="external"&&externalSceneKey(x.key));
 const keys=external.filter(x=>selected.includes(x.key)).map(x=>x.key);
 const bytes=external.filter(x=>keys.includes(x.key)).reduce((n,x)=>n+x.bytes,0);
 const run=async(mode:"delete"|"restore")=>{
  if(disabled||lock.current||mode==="delete"&&!keys.length||mode==="restore"&&!backup)return;
  const room=OBR.room.id,ticket=++epoch.current,current=()=>epoch.current===ticket&&OBR.room.id===room;
  lock.current=true;setBusy(true);setStatus("");setResult(null);
  const guard=async()=>current()&&await OBR.scene.isReady()&&current()&&await OBR.player.getRole()==="GM"&&current();
  try{
   if(!await guard())throw Error("scope");
   const before=await OBR.scene.getMetadata();if(!current())return;
   const targets=mode==="delete"?keys:Object.keys(backup!.entries);
   const anchor=await sceneAnchorDigest(before,targets);if(!current())return;
   const saved=mode==="delete"?externalSceneBackup(room,before,targets,anchor):parseExternalSceneBackup(backup,room);
   if(mode==="restore")externalSceneRestorePatch(before,saved,room,anchor);
   if(!window.confirm(tr(mode==="delete"?"confirmDelete":"confirmRestore")+"\n"+targets.join("\n")))return;
   if(!await guard())throw Error("scope");
   if(mode==="delete"){
    const raw=JSON.stringify(saved);
    localStorage.setItem(localKey(room),raw);
    if(localStorage.getItem(localKey(room))!==raw)throw Error("backup");
    downloadBackup(saved);setBackup(saved);
   }
   const work=async()=>{
    if(!await guard())throw Error("scope");
    const fresh=await OBR.scene.getMetadata();if(!current())throw Error("scope");
    const digest=await sceneAnchorDigest(fresh,targets);if(!current())throw Error("scope");
    const patch=mode==="delete"?externalSceneDeletePatch(fresh,saved,digest):externalSceneRestorePatch(fresh,saved,room,digest);
    if(!await guard())throw Error("scope");
    const latest=await OBR.scene.getMetadata();if(!current())throw Error("scope");
    if(JSON.stringify(latest)!==JSON.stringify(fresh))throw Error("changed");
    if(Object.keys(patch).length)await OBR.scene.setMetadata(patch);
    if(!await guard())throw Error("scope");
    const after=await OBR.scene.getMetadata();if(!current())return;
    const changed=Object.keys(patch).filter(k=>mode==="delete"?after[k]===undefined:JSON.stringify(after[k])===JSON.stringify(patch[k])).length;
    setRows(sceneMetadataEntries(after));setSelected([]);setResult({before:jsonBytes(before),after:jsonBytes(after),changed});
    setStatus(changed===Object.keys(patch).length?"done":"partial");
   };
   if(navigator.locks?.request)await navigator.locks.request(SUITE_PREFIX+"environment/scene-write/"+room,work);else await work();
  }catch(error){if(current()){console.warn("[TGM external scene cleanup]",error);const reason=error instanceof Error?error.message:"";setStatus(["scope","changed","invalid","backup"].includes(reason)?reason:"error");}}
  finally{if(current()){lock.current=false;setBusy(false);}}
 };
 const load=(raw:unknown)=>{try{setBackup(parseExternalSceneBackup(raw,OBR.room.id));setStatus("backupLoaded");}catch{setBackup(null);setStatus("invalid");}};
 return <div className="env-item">
  <h3 className="env-subheading">{tr("title")}</h3>
  <small>{tr("help")}</small>
  {external.map(row=><label key={row.key} style={{overflowWrap:"anywhere"}}><input type="checkbox" disabled={disabled||busy} checked={selected.includes(row.key)} onChange={e=>setSelected(old=>e.target.checked?[...old,row.key]:old.filter(k=>k!==row.key))}/>{row.key} · {fmt(row.bytes)} B</label>)}
  <small>{tr("selected")} : {fmt(bytes)} B</small>
  <button type="button" className="core-ws-danger" disabled={disabled||busy||!keys.length} onClick={()=>void run("delete")}>{tr("delete")}</button>
  <details><summary>{tr("restore")}</summary><small>{tr("restoreHelp")}</small>
   <button type="button" disabled={disabled||busy} onClick={()=>{try{load(JSON.parse(localStorage.getItem(localKey(OBR.room.id))??"null"));}catch{setStatus("invalid");}}}>{tr("loadLocal")}</button>
   <label>{tr("loadFile")}<input type="file" accept=".json,application/json" disabled={disabled||busy} onChange={e=>{const file=e.target.files?.[0],ticket=epoch.current,room=OBR.room.id;e.target.value="";if(file)void file.text().then(raw=>{if(ticket===epoch.current&&room===OBR.room.id)try{load(JSON.parse(raw));}catch{setStatus("invalid");}}).catch(()=>{if(ticket===epoch.current)setStatus("invalid");});}}/></label>
   {backup&&<><small>{Object.keys(backup.entries).length} {tr("keys")}</small><button type="button" disabled={disabled||busy} onClick={()=>downloadBackup(backup)}>{tr("download")}</button><button type="button" disabled={disabled||busy} onClick={()=>void run("restore")}>{tr("applyRestore")}</button></>}
  </details>
  {status&&<p role="status">{tr(status)}</p>}
  {result&&<small>{fmt(result.before)} B → {fmt(result.after)} B · {fmt(result.changed)} {tr("verifiedKeys")}. {tr("refresh")}</small>}
 </div>;
}
