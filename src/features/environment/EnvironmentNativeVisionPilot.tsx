import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {FlaskConical,Square} from "lucide-react";
import {useI18n} from "../../i18n";
import {NATIVE_PILOT_REQUEST,NATIVE_PILOT_STATUS,NATIVE_PILOT_MS,NATIVE_PILOT_MAX_CELLS,parseNativePilot} from "./nativeVisionPilotModel";
import {clearRoomVisionRequest} from "./visionSafetyService";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
export function EnvironmentNativeVisionPilot({token,visible}:{token:string;visible:boolean}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.nativePilot."+key);
 const [confirmed,setConfirmed]=useState(false),[cells,setCells]=useState(6),[state,setState]=useState(""),[running,setRunning]=useState(false);
 const own=useRef(""),generation=useRef(0),starting=useRef(false),ownerRoom=useRef(""),expiry=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const stop=()=>{
  if(expiry.current!==undefined)clearTimeout(expiry.current);expiry.current=undefined;
  generation.current++;starting.current=false;
  if(own.current&&ownerRoom.current)clearRoomVisionRequest(NATIVE_PILOT_REQUEST,ownerRoom.current,own.current);
  own.current="";ownerRoom.current="";setRunning(false);
 };
 useEffect(()=>{
  setConfirmed(false);setState("");setRunning(false);
  const onStorage=(e:StorageEvent)=>{
   if(e.key===NATIVE_PILOT_STATUS&&own.current){try{const x=JSON.parse(e.newValue??"null");if(x?.room===OBR.room.id&&x.nonce===own.current){setState(x.state);if(x.state!=="active")setRunning(false);}}catch{/* malformed local status */}}
   if((e.key===NATIVE_PILOT_REQUEST||e.key===null)&&own.current){try{const req=parseNativePilot(localStorage.getItem(NATIVE_PILOT_REQUEST),Date.now());if(req?.nonce!==own.current)setRunning(false);}catch{setRunning(false);}}
  };
  window.addEventListener("storage",onStorage);
  return()=>{window.removeEventListener("storage",onStorage);stop();};
 },[token,visible]);
 const start=async()=>{
  if(!confirmed||!visible||running||starting.current||!Number.isInteger(cells)||cells<1||cells>NATIVE_PILOT_MAX_CELLS)return;
  const ticket=++generation.current,room=OBR.room.id;starting.current=true;
  try{
   if(!OBR.isReady||await OBR.player.getRole()!=="GM"||ticket!==generation.current||room!==OBR.room.id)return;
   const issued=Date.now(),nonce=crypto.randomUUID();
   ownerRoom.current=room;own.current=nonce;localStorage.setItem(NATIVE_PILOT_REQUEST,JSON.stringify({room:OBR.room.id,token,nonce,issued,expires:issued+NATIVE_PILOT_MS,cells}));
   setState("requested");setRunning(true);
   expiry.current=setTimeout(()=>{if(own.current===nonce){stop();setState("expired");}},NATIVE_PILOT_MS+100);
  }catch{if(ticket===generation.current){stop();setState("error");}}
  finally{if(ticket===generation.current)starting.current=false;}
 };
 return <EnvironmentDisclosure label={tr("title")}>
  <p>{tr("help")}</p>
  <label><input type="checkbox" checked={confirmed} disabled={running} onChange={e=>setConfirmed(e.target.checked)}/> {tr("confirm")}</label>
  <label>{tr("radius")} <input type="number" min={1} max={NATIVE_PILOT_MAX_CELLS} step={1} value={Number.isFinite(cells)?cells:""} disabled={running} onChange={e=>setCells(e.target.valueAsNumber)}/></label>
  <div className="core-ws-actions"><button type="button" disabled={!confirmed||!visible||running||!Number.isInteger(cells)||cells<1||cells>NATIVE_PILOT_MAX_CELLS} onClick={()=>void start()}><FlaskConical size={15}/>{tr("start")}</button><button type="button" disabled={!running} onClick={()=>{stop();setState("stopped");}}><Square size={15}/>{tr("stop")}</button></div>
  {state&&<p role="status">{tr("status."+state)}</p>}
  <small>{tr("note")}</small>
 </EnvironmentDisclosure>;
}
