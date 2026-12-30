import {smokeSharedRecoveryAction,SMOKE_PREFIX} from "./visionProviderModel";
import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import {subscribeSceneReady,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {scanSmokeArchitecture,migrateSmokeArchitecture,clearResidualSmoke,recoverSharedSmokeItems,type SmokeScan} from "./smokeArchitectureMigrationService";
export function EnvironmentSmokeMigration({recoveryOnly=false}:{recoveryOnly?:boolean}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.migration."+key);
 const [scan,setScan]=useState<SmokeScan|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [selected,setSelected]=useState<string[]>([]),[backedUp,setBackedUp]=useState(false);
 const epoch=useRef(0),lock=useRef(false);
 useEffect(()=>{
  const reset=()=>{epoch.current++;setScan(null);setSelected([]);setBackedUp(false);setMessage("");};
  const off=[subscribeSceneReady(reset),subscribePlayerChange(reset)];return()=>{epoch.current++;off.forEach(fn=>fn());};
 },[]);
 const run=async(fn:(current:()=>boolean)=>Promise<void>)=>{
  if(lock.current)return;lock.current=true;setBusy(true);setMessage("");
  const scene=epoch.current,room=OBR.room.id,current=()=>scene===epoch.current&&room===OBR.room.id;
  try{if(await OBR.player.getRole()==="GM"&&current())await fn(current);}
  catch{if(current())setMessage(tr("error"));}
  finally{lock.current=false;setBusy(false);}
 };
 const analyze=()=>void run(async current=>{const result=await scanSmokeArchitecture(current);if(current()){setScan(result);setSelected([]);setBackedUp(false);if(!result)setMessage(tr("error"));}});
 const backup=()=>{
  if(!scan)return;
  const blob=new Blob([JSON.stringify({format:"tgm-smoke-migration-v1",items:[...new Map([...scan.items,...scan.sharedBlockers].map(i=>[i.id,i])).values()],architecture:scan.scene,smokeMetadata:Object.fromEntries(Object.entries(scan.meta).filter(([k])=>k.startsWith("com.battle-system.smoke/")))},null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="smoke-architecture-backup.json";a.click();setBackedUp(true);setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 const migrate=()=>void run(async current=>{
  if(!scan||!window.confirm(tr("confirm")))return;
  const result=await migrateSmokeArchitecture(scan,current);
  if(!current())return;
  setMessage(result?tr("copied")+" : "+result.copied+" · "+tr("removed")+" : "+result.removed+" · "+tr("skipped")+" : "+result.skipped+(result.copied!==result.removed?" — "+tr("partial"):""):tr("changed"));
  setScan(null);setSelected([]);setBackedUp(false);
 });
 const clean=()=>void run(async current=>{
  if(!window.confirm(tr("cleanConfirm")))return;
  const r=await clearResidualSmoke(current);if(!current())return;
  if(r?.blocked){const result=await scanSmokeArchitecture(current);if(!current())return;setScan(result);setSelected([]);setBackedUp(false);setMessage(tr("sharedRemain")+" ("+ (result?.sharedBlockers.length??r.remaining)+")");}
  else setMessage(r?tr("cleaned")+" : "+r.removed+" · "+tr("remaining")+" : "+r.remaining:tr("error"));
 });
 const recover=()=>void run(async current=>{
  if(!scan||!backedUp||!selected.length||!window.confirm(tr("recoverConfirm")+" ("+selected.length+")"))return;
  const r=await recoverSharedSmokeItems(scan,selected,current);if(!current())return;
  setMessage(r?r.attachments?tr("attachments"):tr("removed")+" : "+r.removed+" · "+tr("detached")+" : "+r.detached+" · "+tr("remaining")+" : "+r.remaining:tr("changed"));
  const result=await scanSmokeArchitecture(current);if(current()){setScan(result);setSelected([]);setBackedUp(false);}
 });
 return <EnvironmentDisclosure label={tr(recoveryOnly?"recoveryTitle":"title")}>
  <><small>{tr("help")}</small><button type="button" disabled={busy} onClick={analyze}>{tr("scan")}</button>
   {scan&&<div className="env-item"><strong>{tr("ready")} : {scan.plan.ready.length} · {tr("skipped")} : {scan.plan.skipped.length}</strong><small>{tr("added")} : {scan.plan.added}</small><small>{tr("capacityPaths")} : {scan.plan.capacity.paths}/{scan.plan.capacity.maxPaths} · {tr("capacityBytes")} : {scan.plan.capacity.bytes}/{scan.plan.capacity.maxBytes} B ({tr(scan.plan.capacity.format)})</small>
    {scan.plan.ready.slice(0,12).map(({item,paths})=><small key={item.id}>{item.name||item.id} — {paths.map(p=>t("environment.architecture."+p.kind)).join(", ")}</small>)}
    {scan.plan.skipped.length>0&&<small>{tr("unsupported")} {scan.plan.skipped.slice(0,8).map(i=>i.name||i.id).join(", ")}</small>}
    {!scan.plan.next&&<p role="alert">{tr("capacity")}</p>}
    <button type="button" disabled={busy||!scan.items.length&&!scan.sharedBlockers.length} onClick={backup}>{tr("backup")}</button>
    <button type="button" className="env-primary" disabled={busy||!scan.plan.next||!scan.plan.ready.length} onClick={migrate}>{tr("transfer")}</button>
   </div>}</>
  {scan&&<div className="env-item"><strong>{tr("sharedBlockers")} : {scan.sharedBlockers.length}</strong>
   {scan.sharedBlockers.length===0?<small>{tr("noShared")}</small>:<><small>{tr("recoverHelp")}</small>
   {scan.sharedBlockers.map(item=>{const action=smokeSharedRecoveryAction(item);return <div key={item.id} className="env-item"><label><input type="checkbox" disabled={busy||action==="review"} checked={selected.includes(item.id)} onChange={e=>setSelected(old=>e.target.checked?[...new Set([...old,item.id])]:old.filter(id=>id!==item.id))}/>{item.name||item.id} — {item.type} / {item.layer}</label><small>{tr("action."+action)} · {item.id}</small><small>{Object.keys(item.metadata).filter(k=>k.startsWith(SMOKE_PREFIX)).map(k=>k.slice(SMOKE_PREFIX.length)).join(", ")}</small></div>;})}
   <button type="button" disabled={busy||!selected.length||!backedUp} onClick={recover}>{tr("recoverSelected")} ({selected.length})</button>{!backedUp&&<small>{tr("backupRequired")}</small>}</>}
  </div>}
  <small>{tr("cleanHelp")}</small><button type="button" disabled={busy} onClick={clean}>{tr("clean")}</button>
  {message&&<p role="status">{message}</p>}
 </EnvironmentDisclosure>;
}
