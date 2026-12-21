import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import {subscribeSceneReady,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {isTokenAssignedToPlayerId} from "../../core/tokens/tokenPlayerAssignment";
import {readEmbeddedStatToken} from "../stats/services/statTokenSceneLinks";
import {readGameSystem} from "../../core/preferences/roomGameSystem";
import {ARCHITECTURE_KEY,parseArchitecture,type WallPath} from "./architectureModel";
import {DOOR_REQUEST_CHANNEL,DOOR_REQUEST_MS,parseDoorRequest,nearbyRequestDoors,type DoorRequest} from "./architectureRequestModel";
import {readVision} from "./visionProfileModel";
import {elevationOf,VISION_ELEVATIONS} from "./architectureElevationModel";
import {writeVisionProfile} from "./visionProfileService";
import {writeArchitecture} from "./architectureService";
import {toggleObstacleDoor} from "./architectureEditModel";
import {FOG_COMPAT_KEY,parseFogCompatibility} from "./fogCompatibilityModel";
import {nativeArchitectureGate} from "./nativeArchitectureModel";
import {useEnvironmentDraft} from "./EnvironmentDraftGuard";
import type {ObrReadyState} from "../../core/obr/obrReady";
type Pending={request:DoorRequest;connectionId:string;playerName:string;tokenName:string;doors:WallPath[]};
export function ArchitectureRequestsPanel({obr,gm}:{obr:ObrReadyState;gm:boolean}){
 const {t}=useI18n(),tr=(k:string)=>t("environment.architecture."+k);
 const [requests,setRequests]=useState<Pending[]>([]),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),[floor,setFloor]=useState(0);
 const epoch=useRef(0),last=useRef(0),lock=useRef(false);
 useEnvironmentDraft(false,busy);
 const check=async(req:DoorRequest,connectionId:string,current:()=>boolean):Promise<Pending|null>=>{
  if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM")return null;
  const [players,items,meta,dpi,system,local]=await Promise.all([OBR.party.getPlayers(),OBR.scene.items.getItems(),OBR.scene.getMetadata(),OBR.scene.grid.getDpi(),readGameSystem(),OBR.scene.local.getItems().catch(()=>null)]);
  if(!current()||!parseDoorRequest(req,OBR.room.id,Date.now()))return null;
  const player=players.find(p=>p.connectionId===connectionId&&p.role==="PLAYER");
  const token=items.find(i=>i.id===req.token&&i.visible&&isSupportedTacticalTokenItem(i));
  if(!player||!token||!isTokenAssignedToPlayerId(token,player.id)||readEmbeddedStatToken(token)?.isHiddenFromPlayers)return null;
  const state=parseArchitecture(meta[ARCHITECTURE_KEY]);if(!state||nativeArchitectureGate({enabled:state.native===true,external:parseFogCompatibility(meta[FOG_COMPAT_KEY])==="external",meta,shared:items,local})!=="active")return null;
  const doors=nearbyRequestDoors(state,token.position,elevationOf(readVision(token.metadata,system)),dpi);
  return doors.length?{request:req,connectionId,playerName:player.name,tokenName:token.name,doors}:null;
 };
 useEffect(()=>{
  if(!obr.isAvailable||!obr.isReady)return;
  let live=true;const seen=new Map<string,number>();
  const reset=()=>{epoch.current++;seen.clear();setRequests([]);setStatus("");};
  let identity="";
  const offs=[subscribeSceneReady(reset),subscribePlayerChange(player=>{const next=player.id+"/"+player.role;if(identity&&identity!==next)reset();identity=next;})];
  const off=gm?OBR.broadcast.onMessage(DOOR_REQUEST_CHANNEL,event=>{
   const now=Date.now(),req=parseDoorRequest(event.data,OBR.room.id,now);if(!req)return;
   for(const [k,v] of seen)if(now-v>DOOR_REQUEST_MS)seen.delete(k);
   const key=event.connectionId+"/"+req.id,rate=event.connectionId+"/rate";
   if(seen.has(key)||now-(seen.get(rate)??0)<1500||seen.size>=128)return;
   seen.set(key,now);seen.set(rate,now);
   const ticket=epoch.current,room=OBR.room.id,current=()=>live&&ticket===epoch.current&&room===OBR.room.id;
   void check(req,event.connectionId,current).then(row=>{if(row&&current())setRequests(old=>[...old.filter(r=>Date.now()-r.request.issued<DOOR_REQUEST_MS&&r.connectionId!==row.connectionId),row].slice(-12));}).catch(()=>undefined);
  }):()=>{};
  const timer=setInterval(()=>setRequests(old=>old.filter(r=>Date.now()-r.request.issued<DOOR_REQUEST_MS)),1000);
  return()=>{live=false;epoch.current++;offs.forEach(fn=>fn());off();clearInterval(timer);};
 },[obr.isAvailable,obr.isReady,gm]);
 const run=async(fn:(current:()=>boolean)=>Promise<void>)=>{
  if(lock.current||!obr.isAvailable||!obr.isReady)return;lock.current=true;setBusy(true);setStatus("");
  const ticket=epoch.current,room=OBR.room.id,current=()=>ticket===epoch.current&&room===OBR.room.id;
  try{await fn(current);}catch{if(current())setStatus("error");}finally{lock.current=false;setBusy(false);}
 };
 const send=()=>void run(async current=>{
  if(Date.now()-last.current<3000||await OBR.player.getRole()!=="PLAYER")return;
  const [selection,self]=await Promise.all([OBR.player.getSelection(),OBR.player.getId()]);
  if(!current()||selection?.length!==1){setStatus("requestSelect");return;}
  const token=(await OBR.scene.items.getItems(selection))[0];
  if(!current()||!token||!token.visible||!isSupportedTacticalTokenItem(token)||!isTokenAssignedToPlayerId(token,self)||readEmbeddedStatToken(token)?.isHiddenFromPlayers){if(current())setStatus("requestSelect");return;}
  last.current=Date.now();await OBR.broadcast.sendMessage(DOOR_REQUEST_CHANNEL,{v:1,room:OBR.room.id,id:crypto.randomUUID(),token:token.id,issued:last.current});
  if(current())setStatus("requestSent");
 });
 const approve=(row:Pending,door:WallPath)=>void run(async current=>{
  const fresh=await check(row.request,row.connectionId,current);
  const target=fresh?.doors.find(d=>d.id===door.id&&JSON.stringify(d)===JSON.stringify(door));
  if(!target||!current()){if(current())setStatus("requestExpired");return;}
  const saved=await writeArchitecture(current,old=>old.native?toggleObstacleDoor(old,target):null);
  if(current()){setRequests(old=>old.filter(r=>r.request.id!==row.request.id));setStatus(saved?"saved":"requestExpired");}
 });
 const changeFloor=()=>void run(async current=>{
  if(await OBR.player.getRole()!=="GM"||!current())return;
  const [selection,system]=await Promise.all([OBR.player.getSelection(),readGameSystem()]);
  if(selection?.length!==1||!current()){if(current())setStatus("requestSelectGM");return;}
  const token=(await OBR.scene.items.getItems(selection))[0];
  if(!current()||!token||!isSupportedTacticalTokenItem(token)){if(current())setStatus("requestSelectGM");return;}
  const profile=readVision(token.metadata,system);
  const saved=await writeVisionProfile(token.id,system,profile,{...profile,elevation:floor||undefined},current);
  if(current())setStatus(saved?"saved":"error");
 });
 return <section className="core-ws-surface core-ws-section"><h2>{tr("requestTitle")}</h2>
  {!gm?<><p>{tr("requestPlayerHelp")}</p><button disabled={busy} type="button" onClick={send}>{tr("requestSend")}</button></>:<>
   <p>{tr("requestGMHelp")}</p>
   {!requests.length?<small>{tr("requestNone")}</small>:requests.map(row=><div className="env-item" key={row.connectionId+"/"+row.request.id}><strong>{row.playerName} · {row.tokenName}</strong>{row.doors.map(door=><button type="button" disabled={busy} key={door.id} onClick={()=>{if(window.confirm(tr("requestConfirm")))approve(row,door);}}>{door.name} · {tr(door.open?"requestClose":"requestOpen")}</button>)}<button type="button" disabled={busy} onClick={()=>setRequests(old=>old.filter(r=>r.request.id!==row.request.id))}>{tr("requestDismiss")}</button></div>)}
   <div className="env-item"><strong>{tr("quickFloor")}</strong><label>{tr("observerElevation")} <select value={floor} disabled={busy} onChange={e=>setFloor(Number(e.target.value))}>{VISION_ELEVATIONS.map(n=><option key={n} value={n}>{n===0?tr("ground"):n}</option>)}</select></label><button type="button" disabled={busy} onClick={changeFloor}>{tr("quickFloorApply")}</button><small>{tr("quickFloorHelp")}</small></div>
  </>}
  {status&&<p role="status">{tr(status)}</p>}
 </section>;
}
