import {automaticBackupEnabled,setAutomaticBackupEnabled,backupLockName} from "../../../core/backup/automaticBackup";
import {protectedRecovery} from "../../../core/backup/checkpointPolicy";
import {useEffect,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {RefreshCw,Download,Trash2,Database} from "lucide-react";
import {useI18n} from "../../../i18n";
import {readRoomMetadata} from "../../../core/obr/roomGateway";
import {roomUsage,externalRoomEntries} from "../../../core/storage/roomBudget";
import {measureLocalStorage} from "../../../core/storage/storageDiagnostics";
import {listCheckpoints,readCheckpoint,deleteCheckpoint,saveCheckpoint,setRecoveryStatus,type CheckpointInfo} from "../../../core/storage/localDatabase";
import {useRememberedFlag} from "../../../shared/hooks/useRememberedUi";
type Usage=ReturnType<typeof roomUsage>;
const amount=(n:number)=>new Intl.NumberFormat(undefined,{maximumFractionDigits:2}).format(n/1000)+" kB";
export function SettingsPerformanceSection(){
 const {t}=useI18n(),tr=(k:string)=>t("storageAudit."+k);
 const [open,setOpen]=useRememberedFlag("settings/storageAudit",false);
 const [usage,setUsage]=useState<Usage|null>(null),[local,setLocal]=useState<{bytes:number;keys:number}|null>(null);
 const [external,setExternal]=useState<ReturnType<typeof externalRoomEntries>>([]);
 const [rows,setRows]=useState<CheckpointInfo[]>([]),[roomId,setRoomId]=useState<string|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[status,setStatus]=useState("");
 const [autoEnabled,setAutoEnabled]=useState(true),[releaseId,setReleaseId]=useState<string|null>(null);
 const [persisted,setPersisted]=useState<boolean|null>(null),[estimate,setEstimate]=useState<StorageEstimate|null>(null),[removeId,setRemoveId]=useState<string|null>(null);
 async function gmScope(){
  if(!OBR.isAvailable)return "local-dev";
  if(!OBR.isReady||await OBR.player.getRole()!=="GM")return null;
  return OBR.room.id||null;
 }
 async function refresh(){
  setError("");setRoomId(null);setRows([]);setUsage(null);setExternal([]);setLocal(null);setEstimate(null);setPersisted(null);
  try{
   if(OBR.isAvailable&&OBR.isReady){const id=OBR.room.id,metadata=await readRoomMetadata();if(OBR.room.id===id){setUsage(roomUsage(metadata));if(await gmScope()===id)setExternal(externalRoomEntries(metadata));}}
   setLocal(measureLocalStorage(localStorage));
   if(navigator.storage?.estimate)setEstimate(await navigator.storage.estimate());
   if(navigator.storage?.persisted)setPersisted(await navigator.storage.persisted());
   const id=await gmScope();
   if(id){const next=await listCheckpoints(id);if(await gmScope()===id){setRows(next);setRoomId(id);setAutoEnabled(automaticBackupEnabled(id));}}
  }catch(e){console.warn("[TGM storage diagnostics]",e);setError(tr("unavailable"));}
 }
 useEffect(()=>{if(open)void refresh();},[open]);
 useEffect(()=>{if(!OBR.isAvailable||!OBR.isReady)return;return OBR.player.onChange(p=>{if(p.role!=="GM"){setRoomId(null);setRows([]);setExternal([]);} });},[]);
 async function act(action:()=>Promise<void>){setBusy(true);setError("");setStatus("");try{await action();}catch(e){console.warn("[TGM storage]",e);setError(tr("unavailable"));}finally{setBusy(false);}}
 async function requireScope(){const id=await gmScope();if(!id||id!==roomId)throw Error("gmOnly");return id;}
 return <section className="core-ws-surface core-ws-section">
 <button type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Database size={16}/> {tr("title")} {open?"▾":"▸"}</button>
 {open?<><p>{tr("help")}</p>
 <button type="button" disabled={busy} onClick={()=>void act(refresh)}><RefreshCw size={14}/> {tr("refresh")}</button>
 {usage?<div className="core-ws-section">
  <strong>{tr("room")} : {amount(usage.total)} / {amount(usage.limit)}</strong>
  <progress aria-label={tr("room")} value={Math.min(usage.total,usage.limit)} max={usage.limit} style={{width:"100%"}}/>
  <p>{tr("suite")} : {amount(usage.suite)} · {tr("target")} : {amount(usage.target)}</p>
  {usage.suite>usage.target?<p role="status">{tr("overTarget")}</p>:null}
  {Object.entries(usage.groups).map(([key,bytes])=><div key={key} style={{display:"flex",justifyContent:"space-between",gap:8}}><span>{tr("module."+key)}</span><span>{amount(bytes)}</span></div>)}
  <p>{tr("overhead")} : {usage.overhead} B</p>
  <p>{tr("remaining")} : {amount(Math.max(0,usage.limit-usage.total))}</p>
  {roomId&&external.length>0?<details className="core-ws-section"><summary>{tr("externalEntries")}</summary><p>{tr("externalHelp")}</p>{external.map(entry=><div key={entry.key} className="core-ws-line" style={{alignItems:"start"}}><span style={{minWidth:0,overflowWrap:"anywhere",flex:1}}>{entry.key}</span><strong>{amount(entry.bytes)}</strong></div>)}</details>:null}
 </div>:<p>{tr("roomUnavailable")}</p>}
 {local?<p>{tr("local")} : {amount(local.bytes)} · {local.keys} {tr("keys")}</p>:null}
 {estimate&&typeof estimate.usage==="number"&&typeof estimate.quota==="number"?<p>{tr("origin")} : {amount(estimate.usage)} / {amount(estimate.quota)}</p>:null}
 {persisted!==null?<p>{tr("persistent")} : {tr(persisted?"yes":"no")}</p>:null}
 {persisted===false&&navigator.storage?.persist?<button type="button" disabled={busy} onClick={()=>void act(async()=>{setPersisted(await navigator.storage.persist());})}>{tr("requestPersistence")}</button>:null}
 {roomId?<div className="core-ws-section">
  <h2>{tr("checkpoints")}</h2><p>{tr("checkpointHelp")}</p>
  {OBR.isAvailable?<label style={{display:"flex",gap:8,alignItems:"center"}}><input type="checkbox" checked={autoEnabled} disabled={busy} onChange={event=>{const enabled=event.target.checked;void act(async()=>{const id=await requireScope();setAutomaticBackupEnabled(id,enabled);setAutoEnabled(enabled);});}}/>{tr("autoEnabled")}</label>:null}
  {rows.some(protectedRecovery)?<p role="alert">{tr("recoveryWarning")}</p>:null}
  <button type="button" disabled={busy} onClick={()=>void act(async()=>{await requireScope();const {collectBackup}=await import("../../../core/backup/backupService");await saveCheckpoint(await collectBackup("all"));await refresh();setStatus(tr("saved"));})}>{tr("create")}</button>
  {!rows.length?<p>{tr("empty")}</p>:rows.map(row=><div key={row.id} className="core-ws-surface core-ws-section">
   <strong>{tr("scope."+row.scope)} · {new Date(row.createdAt).toLocaleString()}</strong><p>{tr("kind."+(row.kind??"manual"))} · {amount(row.bytes)}{protectedRecovery(row)?" · "+tr("protected"):""}</p>
   <div className="core-ws-actions">
   <button type="button" disabled={busy} title={tr("download")} onClick={()=>void act(async()=>{const id=await requireScope();const c=await readCheckpoint(id,row.id);const {downloadBackup}=await import("../../../core/backup/backupService");downloadBackup(JSON.parse(c.payload),"-checkpoint");})}><Download size={14}/> {tr("download")}</button>
   {protectedRecovery(row)?<button type="button" disabled={busy} onClick={()=>setReleaseId(row.id)}>{tr("resolve")}</button>:<button type="button" disabled={busy} title={tr("delete")} onClick={()=>setRemoveId(row.id)}><Trash2 size={14}/> {tr("delete")}</button>}</div>
   {releaseId===row.id?<div className="core-ws-section"><p>{tr("resolveHelp")}</p><div className="core-ws-actions"><button type="button" disabled={busy} onClick={()=>void act(async()=>{const id=await requireScope();const resolve=()=>setRecoveryStatus(id,row.id,"complete");if(navigator.locks)await navigator.locks.request(backupLockName(id),{ifAvailable:true},async lock=>{if(!lock)throw Error("busy");await resolve();});else await resolve();setReleaseId(null);await refresh();})}>{tr("confirmResolve")}</button><button type="button" onClick={()=>setReleaseId(null)}>{t("backup.cancel")}</button></div></div>:null}
   {removeId===row.id?<div className="core-ws-actions"><button type="button" disabled={busy} onClick={()=>void act(async()=>{const id=await requireScope();await deleteCheckpoint(id,row.id);setRemoveId(null);await refresh();})}>{tr("confirmDelete")}</button><button type="button" onClick={()=>setRemoveId(null)}>{t("backup.cancel")}</button></div>:null}
  </div>)}
 </div>:null}
 {status?<p role="status">{status}</p>:null}{error?<p role="alert">{error}</p>:null}
 </>:null}
 </section>;
}
