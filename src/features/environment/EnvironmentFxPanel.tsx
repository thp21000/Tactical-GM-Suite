import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneMetadata,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {FX_EVENT_KEY,LOCAL_FX_REDUCE,EVENT_KINDS,parseEvent,eventTime,type EnvironmentEvent} from "./environmentFxModel";
import {ZONE_SCENE_KEY,parseZones,emptyZones,type ZoneScene} from "./zoneModel";
import {writeEvent} from "./environmentFxService";
export function EnvironmentFxPanel({obr,gm}:{obr:ObrReadyState;gm:boolean}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.fx."+key);
 const [zones,setZones]=useState<ZoneScene>(emptyZones),[event,setEvent]=useState<EnvironmentEvent|null>(null);
 const [kind,setKind]=useState<EnvironmentEvent["kind"]>("mist"),[zone,setZone]=useState(""),[duration,setDuration]=useState(15),[intensity,setIntensity]=useState(60);
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),[now,setNow]=useState(Date.now);
 const [reduce,setReduce]=useState(()=>{try{return localStorage.getItem(LOCAL_FX_REDUCE)==="1";}catch{return false;}});
 const [systemReduce,setSystemReduce]=useState(()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches);
 const epoch=useRef(0),role=useRef(gm);role.current=gm;
 useEffect(()=>{
  const media=window.matchMedia("(prefers-reduced-motion: reduce)"),refresh=()=>setSystemReduce(media.matches);
  media.addEventListener("change",refresh);return()=>media.removeEventListener("change",refresh);
 },[]);
 useEffect(()=>{
  if(!event)return;setNow(Date.now());const end=event.start+event.duration*1000;
  if(end<=Date.now()||event.start>Date.now()+5000)return;
  const tick=setInterval(()=>{const n=Date.now();setNow(n);if(n>=end)clearInterval(tick);},250);
  return()=>clearInterval(tick);
 },[event]);
 useEffect(()=>{
  if(!obr.isAvailable||!obr.isReady)return;
  let live=true,rev=0;
  const refresh=async()=>{
   const request=++rev,scene=epoch.current,room=OBR.room.id,current=()=>live&&request===rev&&scene===epoch.current&&room===OBR.room.id;
   try{const ok=await OBR.scene.isReady();if(!current())return;setReady(ok);if(!ok)return;
    const meta=await OBR.scene.getMetadata();if(!current())return;setEvent(parseEvent(meta[FX_EVENT_KEY]));setZones(parseZones(meta[ZONE_SCENE_KEY]));setNow(Date.now());
   }catch{if(current())setStatus("error");}
  };
  const offReady=subscribeSceneReady(()=>{epoch.current++;setReady(false);setEvent(null);setZones(emptyZones());setZone("");setStatus("");void refresh();});
  let seen="";
  const offMeta=subscribeSceneMetadata(meta=>{const next=JSON.stringify([meta[FX_EVENT_KEY]??null,meta[ZONE_SCENE_KEY]??null]);if(next!==seen){seen=next;void refresh();}});
  void refresh();return()=>{live=false;epoch.current++;offReady();offMeta();};
 },[obr.isAvailable,obr.isReady]);
 const send=async(stop=false)=>{
  if(!gm||busy||!ready)return;const generation=epoch.current,room=OBR.room.id,current=()=>role.current&&epoch.current===generation&&OBR.room.id===room;
  const value=stop?null:parseEvent({v:1,id:crypto.randomUUID(),kind,start:Date.now(),duration,intensity,...(zone?{zoneId:zone}:{})});
  if(!stop&&!value){setStatus("error");return;}
  setBusy(true);setStatus("");
  try{const ok=await writeEvent(value,event,current);if(current()){setStatus(ok?"saved":"error");if(ok){setEvent(value);setNow(Date.now());}}}
  catch{if(current())setStatus("error");}finally{setBusy(false);}
 };
 const phase=eventTime(event,now),activeZones=zones.zones.filter(z=>z.enabled),zoneMissing=!!event?.zoneId&&!activeZones.some(z=>z.id===event.zoneId);
 const toggleReduce=(value:boolean)=>{try{localStorage.setItem(LOCAL_FX_REDUCE,value?"1":"0");setReduce(value);}catch{setStatus("error");}};
 return <section className="core-ws-surface core-ws-section">
  <h2>{tr("title")}</h2><p>{tr("help")}</p>
  <label><input type="checkbox" checked={reduce} onChange={e=>toggleReduce(e.target.checked)}/> {tr("reduce")}</label>
  {systemReduce&&<p>{tr("systemReduce")}</p>}
  {!ready?<p>{t("environment.render.noScene")}</p>:<>
   <p role="status">{event&&phase.active?<><strong>{tr(event.kind)}</strong> · {tr("remaining")} : {Math.ceil(phase.remaining)} s {zoneMissing&&<small>{tr("disabledZone")}</small>}</>:tr("inactive")}</p>
   {gm&&<>
    <label>{tr("event")} <select disabled={busy} value={kind} onChange={e=>setKind(e.target.value as EnvironmentEvent["kind"])}>{EVENT_KINDS.map(k=><option key={k} value={k}>{tr(k)}</option>)}</select></label>
    <label>{tr("scope")} <select disabled={busy} value={zone} onChange={e=>setZone(e.target.value)}><option value="">{tr("scene")}</option>{activeZones.map(z=><option key={z.id} value={z.id}>{z.name}</option>)}{zone&&!activeZones.some(z=>z.id===zone)&&<option value={zone} disabled>{tr("disabledZone")}</option>}</select></label>
    <label>{tr("duration")} <input type="number" min={3} max={60} step={1} value={Number.isFinite(duration)?duration:""} onChange={e=>setDuration(e.target.valueAsNumber)}/></label>
    <label>{tr("intensity")} <input type="range" min={0} max={100} value={intensity} onChange={e=>setIntensity(e.target.valueAsNumber)}/> {intensity}%</label>
    <div style={{display:"flex",gap:6,flexWrap:"wrap"}}><button type="button" disabled={busy||!!zone&&!activeZones.some(z=>z.id===zone)} onClick={()=>void send()}>{tr("launch")}</button><button type="button" disabled={busy||!event||!phase.active} onClick={()=>void send(true)}>{tr("stop")}</button></div>
   </>}
  </>}
  {status&&<p role="status">{tr(status)}</p>}<p className="core-ws-muted">{tr("note")}</p>
 </section>;
}
