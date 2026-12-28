import {readFogRenderSelection} from "./nativeFogRenderIsolation";
import {Activity,RefreshCw,Trash2} from "lucide-react";
import {pruneNeutralEnvironmentMetadata} from "./environmentSceneWrite";
import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneReady,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {MODULE_IDS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {LOCAL_WEATHER_KEY,qualityOf} from "./weatherSceneModel";
import {reducedMotion,requestRenderRefresh} from "./environmentLocalSafety";
import {ownsRenderItem} from "./environmentRenderOwnership";
import {environmentDiagnostics,RENDER_TAGS,type EnvironmentDiagnostic} from "./environmentDiagnosticsModel";
import {EnvironmentRenderTelemetry} from "./EnvironmentRenderTelemetry";
import {EnvironmentValidation} from "./EnvironmentValidation";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {ExternalSceneCleanup} from "./ExternalSceneCleanup";
export function EnvironmentDiagnostics({obr}:{obr:ObrReadyState}){
 const {t,language}=useI18n(),tr=(key:string)=>t("environment.diagnostics."+key);
 const [data,setData]=useState<EnvironmentDiagnostic|null>(null),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),[stamp,setStamp]=useState(0);
 const [timing,setTiming]=useState<{metadata:number;local:number|null}|null>(null);
 const epoch=useRef(0),lock=useRef(false);
 useEffect(()=>{
  if(!obr.isAvailable||!obr.isReady)return;
  const reset=()=>{epoch.current++;lock.current=false;setBusy(false);setData(null);setStamp(0);setTiming(null);setStatus("");};
  const offScene=subscribeSceneReady(reset),offPlayer=subscribePlayerChange(p=>{if(p.role!=="GM")reset();});
  return()=>{epoch.current++;lock.current=false;offScene();offPlayer();};
 },[obr.isAvailable,obr.isReady]);
 const refresh=async()=>{
  if(lock.current||!obr.isAvailable||!obr.isReady)return;
  const ticket=++epoch.current,room=OBR.room.id,current=()=>ticket===epoch.current&&room===OBR.room.id;
  lock.current=true;setBusy(true);setStatus("");setData(null);setStamp(0);setTiming(null);
  try{
   if(!await OBR.scene.isReady()){if(current())setStatus("noScene");return;}if(!current())return;
   if(await OBR.player.getRole()!=="GM"||!current())return;
   const metadataStart=performance.now(),metadataRead=OBR.scene.getMetadata().then(meta=>({meta,ms:performance.now()-metadataStart}));
   const localStart=performance.now(),localRead=OBR.scene.local.getItems(i=>RENDER_TAGS.some(tag=>ownsRenderItem(i,tag))).then(local=>({local,ms:performance.now()-localStart})).catch(()=>({local:null,ms:null}));
   const [metadata,observed]=await Promise.all([metadataRead,localRead]),meta=metadata.meta,local=observed.local;
   if(!current()||await OBR.player.getRole()!=="GM"||!current())return;
   const now=Date.now(),enabled=readPreferences().moduleStates[MODULE_IDS.ENVIRONMENT]===true;
   setData(environmentDiagnostics(meta,local,qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY)),reducedMotion(),enabled,now,readPreferences().moduleStates[MODULE_IDS.VISION]===true,readFogRenderSelection()));setStamp(now);setTiming({metadata:metadata.ms,local:observed.ms});
  }catch{if(current())setStatus("error");}
  finally{if(ticket===epoch.current){lock.current=false;setBusy(false);}}
 };
 const cleanup=async()=>{
  if(lock.current||!data?.entries.some(x=>x.removable))return;
  const ticket=++epoch.current,room=OBR.room.id,current=()=>ticket===epoch.current&&room===OBR.room.id;
  lock.current=true;setBusy(true);setStatus("");
  let removed=0,failed=false;
  try{removed=await pruneNeutralEnvironmentMetadata(current);}catch(error){failed=true;console.warn("[TGM scene cleanup]",error);}
  finally{if(current()){lock.current=false;setBusy(false);}}
  if(current()){const refreshTicket=epoch.current+1;await refresh();if(room===OBR.room.id&&epoch.current===refreshTicket)setStatus(failed?"cleanupError":removed>0?"cleanupDone":"cleanupNone");}
 };
 const fmt=(n:number)=>new Intl.NumberFormat(language).format(n);
 const pair=(n:number,max:number)=>fmt(n)+" / "+fmt(max);
 return <section className="core-ws-surface core-ws-section">
  <h2><Activity size={16} aria-hidden="true"/>{tr("title")}</h2><p>{tr("help")}</p>
  <button type="button" disabled={busy||!obr.isAvailable||!obr.isReady} onClick={()=>void refresh()}><RefreshCw size={14}/>{tr(busy?"reading":"refresh")}</button>
  {status&&<p role="status">{tr(status)}</p>}
  <button type="button" disabled={busy||!obr.isAvailable||!obr.isReady} onClick={()=>{if(requestRenderRefresh(OBR.room.id))setStatus("fxRefreshRequested");else setStatus("error");}}>{tr("fxRebuild")}</button>
  <EnvironmentRenderTelemetry obr={obr}/>
  <EnvironmentValidation obr={obr}/>
  {data&&<>
   <small>{tr("snapshot")} : {new Date(stamp).toLocaleTimeString(language)}</small>
   <dl>
    <dt>{tr("sceneBytes")}</dt><dd>{fmt(data.total)} B</dd>
    <dt>{tr("environmentBytes")}</dt><dd>{fmt(data.environment)} B</dd>
    <dt>{tr("localEffects")}</dt><dd>{data.local?fmt(data.local.localWeather+data.local.localSolar+data.local.localFx):tr("unknown")}</dd>
    <dt>{tr("quality")}</dt><dd>{t("environment.render."+data.quality)} · {tr(data.paused?"paused":data.enabled?"enabled":"disabled")}</dd>
    <dt>{tr("reduced")}</dt><dd>{tr(data.reduced?"yes":"no")}</dd>
   </dl>
   {data.missing.length>0&&<p role="status">{t("environment.recovery.missing")} : {data.missing.map(tag=>t("environment.recovery."+tag)).join(", ")}. {t("environment.recovery.missingHelp")}</p>}
   {data.invalid.length>0&&<p role="alert">{tr("invalidRecords")} : {data.invalid.map(key=>tr("record."+key)).join(", ")}. {tr("invalidHelp")}</p>}
   {data.nearLimit&&<p role="status">{tr("nearLimit")}</p>}
   <EnvironmentDisclosure label={tr("metadataBreakdown")}>
    <small>{tr("metadataBreakdownHelp")}</small>
    <dl>{(["environment","suite","external"] as const).map(owner=><div key={owner}><dt>{tr("metadataOwner."+owner)}</dt><dd>{fmt(data.entries.filter(x=>x.owner===owner).reduce((n,x)=>n+x.bytes,0))} B</dd></div>)}</dl>
    {data.entries.length===0?<small>{tr("metadataEmpty")}</small>:data.entries.map(entry=><div key={entry.key} className="env-item" style={{overflowWrap:"anywhere"}}><strong>{entry.key}</strong><small>{fmt(entry.bytes)} B · {tr("metadataOwner."+entry.owner)}{entry.removable?" · "+tr("metadataRemovable"):""}</small></div>)}
    <button type="button" disabled={busy||!data.entries.some(x=>x.removable)} onClick={()=>void cleanup()}><Trash2 size={14}/>{tr("metadataCleanup")}</button>
    <small>{tr("metadataCleanupHelp")}</small>
    <ExternalSceneCleanup entries={data.entries} disabled={busy}/>
   </EnvironmentDisclosure>
   <div className="env-item"><h3 className="env-subheading">{tr("fxHealth")}</h3><dl>
    <dt>{tr("fxFluidZones")}</dt><dd>{fmt(data.fxDiagnostic.fluidZones)}</dd>
    <dt>{tr("fxExpected")}</dt><dd>{tr(data.fxDiagnostic.expected?"yes":"no")}</dd>
    <dt>{tr("fxObserved")}</dt><dd>{data.fxDiagnostic.observed===null?tr("unknown"):fmt(data.fxDiagnostic.observed)}</dd>
   </dl><small>{tr("fxHealthHelp")}</small></div>
   <div className="env-item">
    <h3 className="env-subheading">{tr("renderHealth")}</h3>
    <small>{tr("renderHealthHelp")}</small>
    {data.anomalies?<><dl>
     <dt>{tr("weatherObjects")}</dt><dd>{pair(data.anomalies.weatherObserved,data.anomalies.weatherExpected)}</dd>
     <dt>{tr("duplicates")}</dt><dd>{data.anomalies.duplicates.length?data.anomalies.duplicates.map(tag=>t("environment.recovery."+tag)).join(", "):tr("no")}</dd>
     <dt>{tr("residual")}</dt><dd>{data.anomalies.residual.length?data.anomalies.residual.map(tag=>t("environment.recovery."+tag)).join(", "):tr("no")}</dd>
    </dl>
    {(data.anomalies.weatherMismatch||data.anomalies.duplicates.length>0||data.anomalies.residual.length>0)&&<p role="status">{tr("renderRecheck")}</p>}
    </>:<p>{tr("unknown")}</p>}
    {timing&&<><dl>
     <dt>{tr("metadataRead")}</dt><dd>{fmt(Math.round(timing.metadata))} ms</dd>
     <dt>{tr("localRead")}</dt><dd>{timing.local===null?tr("unknown"):fmt(Math.round(timing.local))+" ms"}</dd>
    </dl><small>{tr("timingHelp")}</small></>}
   </div>
   <EnvironmentDisclosure label={t("environment.ui.details")}>
    <dl>
     <dt>{tr("zones")}</dt><dd>{pair(data.zones,data.maxZones)} · {fmt(data.enabledZones)} {tr("active")}</dd>
     <dt>{tr("segments")}</dt><dd>{pair(data.segments,data.maxSegments)}</dd>
     <dt>{tr("zoneBytes")}</dt><dd>{pair(data.zoneBytes,data.maxZoneBytes)} B</dd>
     <dt>{tr("lights")}</dt><dd>{pair(data.lights,data.maxLights)} · {fmt(data.enabledLights)} {tr("active")}</dd>
     <dt>{tr("lightBytes")}</dt><dd>{pair(data.lightBytes,data.maxLightBytes)} B</dd>
     <dt>{tr("weather")}</dt><dd>{pair(data.weather,data.maxWeather)}</dd>
     <dt>{tr("localWeather")}</dt><dd>{pair(data.localWeather,data.maxLocalWeather)}</dd>
     <dt>{tr("localCounts")}</dt><dd>{data.local?[data.local.localWeather,data.local.localSolar,data.local.localFx].map(fmt).join(" / "):tr("unknown")}</dd>
     <dt>{tr("schedules")}</dt><dd>{pair(data.schedules,data.maxSchedules)}</dd>
     <dt>{tr("event")}</dt><dd>{tr(data.eventReserved?"yes":"no")}</dd>
    </dl>
   </EnvironmentDisclosure>
   <p className="core-ws-muted">{tr("note")}</p>
  </>}
 </section>;
}
