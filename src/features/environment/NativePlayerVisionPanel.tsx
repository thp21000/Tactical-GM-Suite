import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneReady,subscribeSceneMetadata,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {ARCHITECTURE_KEY,parseArchitecture,type ArchitectureScene} from "./architectureModel";
import {writeArchitecture} from "./architectureService";
import {NATIVE_PLAYER_STATUS} from "./nativePlayerOwnership";
import type {NativePlayerState} from "./nativePlayerVisionModel";
import {useEnvironmentDraft} from "./EnvironmentDraftGuard";
export function NativePlayerVisionPanel({obr,gm}:{obr:ObrReadyState;gm:boolean}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.playerEngine."+key);
 const [scene,setScene]=useState<ArchitectureScene|null>(null),[status,setStatus]=useState<{state:NativePlayerState;count:number}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const epoch=useRef(0),lock=useRef(false);
 useEnvironmentDraft(false,busy);
 useEffect(()=>{
  if(!obr.isAvailable||!obr.isReady)return;
  let live=true,rev=0,identity="";
  const sync=()=>{try{const x=JSON.parse(localStorage.getItem(NATIVE_PLAYER_STATUS)??"null");setStatus(x?.room===OBR.room.id?x:null);}catch{setStatus(null);}};
  const refresh=async()=>{const ticket=++rev,room=OBR.room.id;try{const meta=await OBR.scene.getMetadata();if(live&&rev===ticket&&room===OBR.room.id)setScene(gm?parseArchitecture(meta[ARCHITECTURE_KEY]):null);}catch{if(live&&rev===ticket)setScene(null);}};
  const reset=()=>{epoch.current++;setScene(null);setStatus(null);void refresh();};
  const offs=[subscribeSceneReady(reset),subscribeSceneMetadata(()=>void refresh()),subscribePlayerChange(p=>{const next=p.id+"/"+p.role;if(identity!==next){identity=next;reset();}})];
  const storage=(e:StorageEvent)=>{if(e.key===NATIVE_PLAYER_STATUS||e.key===null)sync();};window.addEventListener("storage",storage);sync();void refresh();
  return()=>{live=false;epoch.current++;offs.forEach(fn=>fn());window.removeEventListener("storage",storage);};
 },[obr.isAvailable,obr.isReady,gm]);
 const toggle=async()=>{if(!gm||!scene||lock.current)return;const next=!scene.playerVision;if(next&&(!scene.native||!window.confirm(tr("confirm"))))return;lock.current=true;setBusy(true);setError(false);const ticket=epoch.current,room=OBR.room.id,current=()=>ticket===epoch.current&&room===OBR.room.id;
  try{const saved=await writeArchitecture(current,old=>{if(next&&!old.native)return null;const {playerVision:_,...rest}=old;return next?{...rest,playerVision:true}:rest;});if(current()){if(saved)setScene(saved);else setError(true);}}catch{if(current())setError(true);}finally{lock.current=false;setBusy(false);}
 };
 return <section className="core-ws-surface core-ws-section"><h2>{tr("title")}</h2>
  {gm?<><p>{tr("help")}</p><p>{tr(scene?.playerVision?"enabled":"disabled")}</p><button type="button" disabled={busy||!scene||!scene.native} onClick={()=>void toggle()}>{tr(scene?.playerVision?"stop":"start")}</button><small>{tr("gmLocal")}</small></>:<><p>{tr("playerHelp")}</p><p role="status">{tr("state."+(status?.state??"off"))}{status?.state==="active"?" · "+status.count:""}</p></>}
  {error&&<p role="alert">{tr("state.error")}</p>}
 </section>;
}
