import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneReady,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {RENDER_CHANNELS,RENDER_COUNTERS,type RenderTelemetry} from "./renderTelemetryModel";
import {readRenderTelemetry} from "./renderTelemetry";
export function EnvironmentRenderTelemetry({obr}:{obr:ObrReadyState}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.telemetry."+key);
 const [data,setData]=useState<RenderTelemetry|null>(null),[busy,setBusy]=useState(false),[unavailable,setUnavailable]=useState(false);
 const epoch=useRef(0),lock=useRef(false);
 useEffect(()=>{
  if(!obr.isAvailable||!obr.isReady)return;
  const reset=()=>{epoch.current++;lock.current=false;setData(null);setBusy(false);setUnavailable(false);};
  const scene=subscribeSceneReady(reset),player=subscribePlayerChange(p=>{if(p.role!=="GM")reset();});
  return()=>{epoch.current++;lock.current=false;scene();player();};
 },[obr.isAvailable,obr.isReady]);
 const refresh=async()=>{
  if(lock.current||!obr.isAvailable||!obr.isReady)return;
  const ticket=++epoch.current,room=OBR.room.id,current=()=>epoch.current===ticket&&room===OBR.room.id;
  lock.current=true;setBusy(true);setData(null);setUnavailable(false);
  try{
   if(await OBR.player.getRole()!=="GM"||!current())return;
   const result=await readRenderTelemetry(room);
   if(!current()||await OBR.player.getRole()!=="GM"||!current())return;
   setData(result);setUnavailable(result===null);
  }catch{if(current())setUnavailable(true);}
  finally{if(current()){lock.current=false;setBusy(false);}}
 };
 return <section className="env-item">
  <h3 className="env-subheading">{tr("title")}</h3>
  <small>{tr("help")}</small>
  <button type="button" disabled={busy||!obr.isReady||!obr.isAvailable} onClick={()=>void refresh()}>{tr(busy?"reading":"read")}</button>
  {unavailable&&<p role="status">{tr("unavailable")}</p>}
  {data&&<EnvironmentDisclosure label={tr("details")}>
   {RENDER_CHANNELS.map(channel=><div className="env-item" key={channel}><strong>{tr(channel)}</strong>
    <dl>{RENDER_COUNTERS.map(key=><div key={key}><dt>{tr(key)}</dt><dd>{data[channel][key]}</dd></div>)}</dl>
   </div>)}
   <small>{tr("note")}</small>
  </EnvironmentDisclosure>}
 </section>;
}
