import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import {subscribeSceneReady,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {scanSmokeArchitecture,migrateSmokeArchitecture,clearResidualSmoke,type SmokeScan} from "./smokeArchitectureMigrationService";
export function EnvironmentSmokeMigration({recoveryOnly=false}:{recoveryOnly?:boolean}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.migration."+key);
 const [scan,setScan]=useState<SmokeScan|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const epoch=useRef(0),lock=useRef(false);
 useEffect(()=>{
  const reset=()=>{epoch.current++;setScan(null);setMessage("");};
  const off=[subscribeSceneReady(reset),subscribePlayerChange(reset)];return()=>{epoch.current++;off.forEach(fn=>fn());};
 },[]);
 const run=async(fn:(current:()=>boolean)=>Promise<void>)=>{
  if(lock.current)return;lock.current=true;setBusy(true);setMessage("");
  const scene=epoch.current,room=OBR.room.id,current=()=>scene===epoch.current&&room===OBR.room.id;
  try{if(await OBR.player.getRole()==="GM"&&current())await fn(current);}
  catch{if(current())setMessage(tr("error"));}
  finally{lock.current=false;setBusy(false);}
 };
 const analyze=()=>void run(async current=>{const result=await scanSmokeArchitecture(current);if(current()){setScan(result);if(!result)setMessage(tr("error"));}});
 const backup=()=>{
  if(!scan)return;
  const blob=new Blob([JSON.stringify({format:"tgm-smoke-migration-v1",items:scan.items,architecture:scan.scene,smokeMetadata:Object.fromEntries(Object.entries(scan.meta).filter(([k])=>k.startsWith("com.battle-system.smoke/")))},null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="smoke-architecture-backup.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 const migrate=()=>void run(async current=>{
  if(!scan||!window.confirm(tr("confirm")))return;
  const result=await migrateSmokeArchitecture(scan,current);
  if(!current())return;
  setMessage(result?tr("copied")+" : "+result.copied+" · "+tr("removed")+" : "+result.removed+" · "+tr("skipped")+" : "+result.skipped+(result.copied!==result.removed?" — "+tr("partial"):""):tr("changed"));
  setScan(null);
 });
 const clean=()=>void run(async current=>{
  if(!window.confirm(tr("cleanConfirm")))return;
  const r=await clearResidualSmoke(current);if(current())setMessage(r?r.blocked?tr("sharedRemain"):tr("cleaned")+" : "+r.removed+" · "+tr("remaining")+" : "+r.remaining:tr("error"));
 });
 return <EnvironmentDisclosure label={tr(recoveryOnly?"recoveryTitle":"title")}>
  {!recoveryOnly&&<><small>{tr("help")}</small><button type="button" disabled={busy} onClick={analyze}>{tr("scan")}</button>
   {scan&&<div className="env-item"><strong>{tr("ready")} : {scan.plan.ready.length} · {tr("skipped")} : {scan.plan.skipped.length}</strong><small>{tr("added")} : {scan.plan.added}</small>
    {scan.plan.ready.slice(0,12).map(({item,paths})=><small key={item.id}>{item.name||item.id} — {paths.map(p=>t("environment.architecture."+p.kind)).join(", ")}</small>)}
    {scan.plan.skipped.length>0&&<small>{tr("unsupported")} {scan.plan.skipped.slice(0,8).map(i=>i.name||i.id).join(", ")}</small>}
    {!scan.plan.next&&<p role="alert">{tr("capacity")}</p>}
    <button type="button" disabled={busy||!scan.items.length} onClick={backup}>{tr("backup")}</button>
    <button type="button" className="env-primary" disabled={busy||!scan.plan.next||!scan.plan.ready.length} onClick={migrate}>{tr("transfer")}</button>
   </div>}</>}
  <small>{tr("cleanHelp")}</small><button type="button" disabled={busy} onClick={clean}>{tr("clean")}</button>
  {message&&<p role="status">{message}</p>}
 </EnvironmentDisclosure>;
}
