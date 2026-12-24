import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneReady,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {APP_VERSION,APP_COMMIT} from "../../core/constants/version";
import {RENDER_CHANNELS,RENDER_COUNTERS,renderTelemetryDelta,renderMeasurementReport,type RenderTelemetrySample,type RenderTelemetry} from "./renderTelemetryModel";
import {readRenderTelemetrySample} from "./renderTelemetry";
export function EnvironmentRenderTelemetry({obr}:{obr:ObrReadyState}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.telemetry."+key);
 const [data,setData]=useState<RenderTelemetry|null>(null),[busy,setBusy]=useState(false),[unavailable,setUnavailable]=useState(false);
 const [baseline,setBaseline]=useState<RenderTelemetrySample|null>(null),[measurement,setMeasurement]=useState<ReturnType<typeof renderTelemetryDelta>>(null),[invalid,setInvalid]=useState(false);
 const epoch=useRef(0),lock=useRef(false);
 useEffect(()=>{
  if(!obr.isAvailable||!obr.isReady)return;
  const reset=()=>{epoch.current++;lock.current=false;setData(null);setBusy(false);setUnavailable(false);setBaseline(null);setMeasurement(null);setInvalid(false);};
  const scene=subscribeSceneReady(reset),player=subscribePlayerChange(p=>{if(p.role!=="GM")reset();});
  return()=>{epoch.current++;lock.current=false;scene();player();};
 },[obr.isAvailable,obr.isReady]);
 const refresh=async(mode:"read"|"start"|"end"="read")=>{
  if(lock.current||!obr.isAvailable||!obr.isReady)return;
  const ticket=++epoch.current,room=OBR.room.id,current=()=>epoch.current===ticket&&room===OBR.room.id;
  lock.current=true;setBusy(true);setData(null);setUnavailable(false);
  try{
   if(await OBR.player.getRole()!=="GM"||!current())return;
   const result=await readRenderTelemetrySample(room);
   if(!current()||await OBR.player.getRole()!=="GM"||!current())return;
   setData(result?.counters??null);setUnavailable(result===null);
   if(mode==="start"){setBaseline(result);setMeasurement(null);setInvalid(false);}
   if(mode==="end"&&result&&baseline){const delta=renderTelemetryDelta(baseline,result);setMeasurement(delta);setInvalid(!delta);setBaseline(null);}
  }catch{if(current())setUnavailable(true);}
  finally{if(current()){lock.current=false;setBusy(false);}}
 };
 const download=async()=>{
  const ticket=epoch.current,room=OBR.room.id;
  try{if(!measurement||await OBR.player.getRole()!=="GM"||ticket!==epoch.current||room!==OBR.room.id)return;
   const report=renderMeasurementReport(measurement,APP_VERSION,APP_COMMIT,Date.now()),url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"})),a=document.createElement("a");
   a.href=url;a.download="tgm-render-measurement-"+APP_VERSION+".json";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch{if(ticket===epoch.current)setUnavailable(true);}
 };
 return <section className="env-item">
  <h3 className="env-subheading">{tr("title")}</h3>
  <small>{tr("help")}</small>
  <button type="button" disabled={busy||!obr.isReady||!obr.isAvailable} onClick={()=>void refresh()}>{tr(busy?"reading":"read")}</button>
  {unavailable&&<p role="status">{tr("unavailable")}</p>}
  <EnvironmentDisclosure label={tr("measurementTitle")}>
   <small>{tr("measurementHelp")}</small>
   <div className="core-ws-actions"><button type="button" disabled={busy||!obr.isReady||!obr.isAvailable||!!baseline} onClick={()=>void refresh("start")}>{tr("measurementStart")}</button><button type="button" disabled={busy||!baseline} onClick={()=>void refresh("end")}>{tr("measurementEnd")}</button><button type="button" disabled={busy||!baseline} onClick={()=>{setBaseline(null);setInvalid(false);}}>{tr("measurementCancel")}</button></div>
   {baseline&&<small role="status">{tr("measurementRunning")}</small>}{invalid&&<small role="alert">{tr("measurementInvalid")}</small>}
   {measurement&&<><strong>{tr("measurementDuration")} : {(measurement.durationMs/1000).toFixed(2)} s</strong>{RENDER_CHANNELS.map(channel=><div key={channel} className="env-item"><strong>{tr(channel)}</strong><dl>{(["runs","reconciles","reads","adds","updates","deletes","errors","retries"] as const).map(key=><div key={key}><dt>{tr(key)}</dt><dd>{measurement.counters[channel][key]}</dd></div>)}</dl></div>)}<button type="button" disabled={busy} onClick={()=>void download()}>{tr("measurementExport")}</button></>}
  </EnvironmentDisclosure>
  {data&&<EnvironmentDisclosure label={tr("details")}>
   {RENDER_CHANNELS.map(channel=><div className="env-item" key={channel}><strong>{tr(channel)}</strong>
    <dl>{RENDER_COUNTERS.map(key=><div key={key}><dt>{tr(key)}</dt><dd>{data[channel][key]}</dd></div>)}</dl>
   </div>)}
   <small>{tr("note")}</small>
  </EnvironmentDisclosure>}
 </section>;
}
