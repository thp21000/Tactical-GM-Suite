import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {Download,Upload,Database,X} from "lucide-react";
import {useI18n} from "../../i18n";
import {useRememberedFlag} from "../hooks/useRememberedUi";
import type {Backup,BackupScope} from "../../core/backup/backupFormat";
const MAX_BACKUP_BYTES=25*1024*1024;
const service=()=>import("../../core/backup/backupService");
export function BackupPanel({scope,compact=false}:{scope:BackupScope;compact?:boolean}){
 const {t}=useI18n(),tr=(key:string)=>t("backup."+key);
 const [allowed,setAllowed]=useState(!OBR.isAvailable);
 const [open,setOpen]=useRememberedFlag("backup/"+scope,false);
 const [compactOpen,setCompactOpen]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null);
 const [pending,setPending]=useState<Backup|null>(null),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),[done,setDone]=useState(false);
 const input=useRef<HTMLInputElement>(null);
 useEffect(()=>{if(!OBR.isAvailable)return;let active=true,off:undefined|(()=>void);const ready=()=>{if(!active)return;void OBR.player.getRole().then(role=>{if(active)setAllowed(role==="GM");});off=OBR.player.onChange(p=>{if(active)setAllowed(p.role==="GM");});};if(OBR.isReady)ready();else OBR.onReady(ready);return()=>{active=false;off?.();};},[]);
 useEffect(()=>{const el=dialog.current;if(!el)return;if(compactOpen&&allowed&&!el.open)el.showModal();else if((!compactOpen||!allowed)&&el.open)el.close();},[compactOpen,allowed]);
 if(!allowed)return null;
 const error=(e:unknown)=>{const key=e instanceof Error?e.message:"";setStatus(tr(["format","keys","scene","token","room","gmOnly","roomMismatch","sceneMismatch","systemMismatch","activeCombat","invalid","storage","size","roomQuota","checkpointStorage","privateNotesInvalid","privateNotesConflict","reachLibraryMissing","reachLibraryInvalid","reachLibraryConflict"].includes(key)?key:"error"));};
 const run=async(action:()=>Promise<void>)=>{setBusy(true);setStatus("");try{await action();}catch(e){console.error("[Backup]",e);error(e);}finally{setBusy(false);}};
 const body=<><p>{tr(scope==="all"?"allHelp":"moduleHelp")}</p>
 <div className="core-ws-actions"><button type="button" disabled={busy||done} onClick={()=>void run(async()=>{const {downloadBackup,collectBackup}=await service();downloadBackup(await collectBackup(scope));setStatus(tr("exported"));})}><Download size={15}/>{tr("export")}</button>
 <button type="button" disabled={busy||done} onClick={()=>input.current?.click()}><Upload size={15}/>{tr("import")}</button></div>
 <input ref={input} type="file" accept=".json,application/json" hidden onChange={event=>{const file=event.target.files?.[0];event.target.value="";if(!file)return;setPending(null);void run(async()=>{if(file.size>MAX_BACKUP_BYTES)throw Error("size");const {prepareRestore}=await service();const {backup}=await prepareRestore(JSON.parse(await file.text()),scope);setPending(backup);});}}/>
 {pending?<div className="core-ws-section"><strong>{tr("confirm")}</strong><p>{tr("confirmHelp")}</p><p>{pending.createdAt} · {pending.gameSystem} · {pending.tokens.length} {tr("tokens")}</p><div className="core-ws-actions"><button type="button" disabled={busy} onClick={()=>void run(async()=>{const {restoreBackup}=await service();await restoreBackup(pending,scope);setPending(null);setDone(true);setStatus(tr("restored"));})}>{tr("restore")}</button><button type="button" disabled={busy} onClick={()=>setPending(null)}>{tr("cancel")}</button></div></div>:null}
 {status?<p role="status">{status}</p>:null}{done?<button type="button" onClick={()=>window.location.reload()}>{tr("reload")}</button>:null}</>;
 if(compact)return <div className="tgm-backup-compact">
   <button type="button" className="tgm-backup-trigger" aria-label={tr("title")} title={tr("title")} aria-haspopup="dialog" aria-expanded={compactOpen} onClick={()=>setCompactOpen(true)}><Database size={18}/></button>
   <dialog ref={dialog} className="tgm-backup-dialog" aria-label={tr("title")} onCancel={event=>{event.preventDefault();if(!busy)setCompactOpen(false);}} onClose={()=>{setCompactOpen(false);setPending(null);}}>
    <div className="core-ws core-ws-section">
     <header className="tgm-backup-dialog-header"><strong>{tr("title")}</strong><button type="button" className="tgm-backup-close" title={tr("cancel")} aria-label={tr("cancel")} disabled={busy} onClick={()=>setCompactOpen(false)}><X size={17}/></button></header>
     {body}
    </div>
   </dialog>
 </div>;
 return <section className="core-ws-surface core-ws-section tgm-backup">
   <button type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Database size={15}/>{tr("title")} {open?"▾":"▸"}</button>
   {open?body:null}
 </section>;
}
