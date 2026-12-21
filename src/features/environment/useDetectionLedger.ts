import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {subscribeSceneReady,subscribePlayerChange} from "../../core/obr/sdkEvents";
import type {ObrReadyState} from "../../core/obr/obrReady";
import type {VisionSystem} from "./environmentModel";
import type {DetectionRecord,DetectionState} from "./creatureDetectionModel";
import {detectionScope,loadDetection,saveDetection,clearSceneDetection,DETECTION_SIGNAL} from "./detectionStorage";
export function useDetectionLedger(obr:ObrReadyState,gm:boolean,system:VisionSystem){
 const [records,setRecords]=useState<DetectionRecord[]>([]),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const epoch=useRef(0),lock=useRef(false),scope=useRef<Awaited<ReturnType<typeof detectionScope>>|null>(null),refreshRef=useRef(()=>{});
 useEffect(()=>{
  let live=true,identity="";
  const reset=()=>{epoch.current++;scope.current=null;setRecords([]);setReady(false);setError(false);};
  reset();if(!gm||!obr.isAvailable||!obr.isReady)return;
  const refresh=async()=>{
   const ticket=++epoch.current,room=OBR.room.id,current=()=>live&&ticket===epoch.current&&room===OBR.room.id;
   try{const nextScope=await detectionScope(system,current),next=await loadDetection(nextScope,current);if(current()){scope.current=nextScope;setRecords(next);setReady(true);setError(false);}}
   catch{if(current()){scope.current=null;setRecords([]);setReady(false);setError(true);}}
  };
  refreshRef.current=()=>{if(!lock.current)void refresh();};
  const offs=[subscribeSceneReady(value=>{reset();if(value)void refresh();}),subscribePlayerChange(p=>{const next=p.id+"/"+p.role;if(identity!==next){identity=next;reset();if(p.role==="GM")void refresh();}})];
  const storage=(e:StorageEvent)=>{if(e.key===DETECTION_SIGNAL||e.key===null)refreshRef.current();};
  window.addEventListener("storage",storage);void refresh();
  return()=>{live=false;epoch.current++;scope.current=null;offs.forEach(off=>off());window.removeEventListener("storage",storage);refreshRef.current=()=>{};};
 },[gm,obr.isAvailable,obr.isReady,system]);
 const run=async(work:(scope:Awaited<ReturnType<typeof detectionScope>>,current:()=>boolean)=>Promise<DetectionRecord[]>)=>{
  if(!gm||!ready||!scope.current||lock.current)return;
  const active=scope.current,ticket=epoch.current,current=()=>ticket===epoch.current&&scope.current===active&&OBR.room.id===active.room;
  lock.current=true;setBusy(true);setError(false);
  try{const next=await work(active,current);if(current())setRecords(next);}
  catch{if(current())setError(true);}
  finally{lock.current=false;setBusy(false);refreshRef.current();}
 };
 return {records:gm&&ready?records:[],ready:gm&&ready,busy,error,save:(a:string,b:string,state:DetectionState|undefined)=>run((scope,current)=>saveDetection(scope,a,b,state,current)),clearScene:()=>run(clearSceneDetection)};
}
