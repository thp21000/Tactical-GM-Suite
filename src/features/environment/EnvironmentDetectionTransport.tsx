import OBR from "@owlbear-rodeo/sdk";
import {useEffect,useRef,useState} from "react";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneReady,subscribeSceneItems,subscribeSceneMetadata,subscribePlayerChange,subscribeRoomMetadata} from "../../core/obr/sdkEvents";
import {EnvironmentDetectionMap} from "./EnvironmentDetectionMap";
import {EnvironmentDetectionMarkers} from "./EnvironmentDetectionMarkers";
import {detectionBriefForObserver} from "./detectionMarkerModel";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {DETECTION_SIGNAL} from "./detectionStorage";
import {DETECTION_TRANSPORT_CHANNEL,DETECTION_TTL_MS,DetectionReplayWindow,createDetectionKeyPair,newDetectionRequestId,parseDetectionRequest,parseDetectionEnvelope,parseDetectionContext,openDetectionBrief,type DetectionContext,type DetectionRequest,type DetectionKeyPair} from "./detectionTransportModel";
import {validateRequest,validateResponse,approveDetectionRequest,listMaskedDetectionCandidates} from "./detectionTransportService";
import type {DetectionBrief,MaskedDetectionCandidate} from "./creatureDetectionModel";
import type {VisionSystem} from "./environmentModel";
type Choice={id:string;name:string};
type Pending={request:DetectionRequest;sender:string;playerId:string;playerName:string;observerName:string;candidates:MaskedDetectionCandidate[]};
type Actions={request:(observer:string,gmConnection:string)=>void;approve:(ids:readonly string[],art:boolean)=>void;cancel:()=>void};
export function EnvironmentDetectionTransport({obr,gm,system,characters}:{obr:ObrReadyState;gm:boolean;system:VisionSystem;characters:readonly Choice[]}){
 const {t}=useI18n(),tr=(key:string)=>t("vision.transport."+key);
 const [enabled,setEnabled]=useState(false),[gms,setGms]=useState<Choice[]>([]),[observer,setObserver]=useState(""),[recipient,setRecipient]=useState("");
 const [pending,setPending]=useState<Pending|null>(null),[brief,setBrief]=useState<{observer:string;expires:number;brief:DetectionBrief;request:string;context:DetectionContext}|null>(null),[status,setStatus]=useState(""),[busy,setBusy]=useState(false);
 const actions=useRef<Actions|null>(null);
 const [approved,setApproved]=useState<string[]>([]),[shareArt,setShareArt]=useState(false);
 useEffect(()=>{
  if(!enabled||!obr.isAvailable||!obr.isReady){setPending(null);setApproved([]);setShareArt(false);setBrief(null);setBusy(false);setStatus("");setGms([]);return;}
  let live=true,epoch=0,working=false,queued:Pending|null=null,waiting:{context:DetectionContext;key:DetectionKeyPair}|null=null,expiry:ReturnType<typeof setTimeout>|undefined,partySignature="",selfSignature="";
  const replay=new DetectionReplayWindow();
  const room=OBR.room.id;
  const current=(ticket:number)=>()=>live&&epoch===ticket&&OBR.room.id===room;
  const clear=(message="")=>{epoch++;working=false;queued=null;waiting=null;if(expiry!==undefined)clearTimeout(expiry);expiry=undefined;setPending(null);setApproved([]);setShareArt(false);setBrief(null);setBusy(false);setStatus(message);};
  const arm=(c:DetectionContext)=>{if(expiry!==undefined)clearTimeout(expiry);expiry=setTimeout(()=>clear("expired"),Math.max(0,c.issued+DETECTION_TTL_MS-Date.now()));};
  const fail=(ticket:number)=>{if(current(ticket)())clear("failed");};
  const refreshParty=async()=>{try{const players=await OBR.party.getPlayers();if(live)setGms(players.filter(p=>p.role==="GM").map(p=>({id:p.connectionId,name:p.name})));}catch{if(live)setGms([]);}};
  const request=async(id:string,g:string)=>{
   if(gm||working||waiting||!id||!g)return;
   clear();working=true;setBusy(true);setStatus("waiting");const ticket=epoch,check=current(ticket);
   try{
    const connection=await OBR.player.getConnectionId();
    const context:DetectionContext={room,gmConnection:g,playerConnection:connection,observer:id,system,request:newDetectionRequestId(),issued:Date.now()};
    await validateResponse(context,g,check);
    const key=await createDetectionKeyPair();await validateResponse(context,g,check);
    if(!check()||!parseDetectionContext(context))throw Error("scope");
    waiting={context,key};arm(context);
    const packet:DetectionRequest={v:1,kind:"request",context,publicKey:key.publicKey};
    // The response can arrive before sendMessage resolves. Release the send
    // lock before dispatch; the pending nonce remains the single-use gate.
    working=false;setBusy(false);
    try{await OBR.broadcast.sendMessage(DETECTION_TRANSPORT_CHANNEL,packet,{destination:"REMOTE"});}
    catch{if(check()&&waiting?.context.request===context.request)fail(ticket);}
   }catch{fail(ticket);}
  };
  const approve=async(ids:readonly string[],art:boolean)=>{
   if(!gm||working||!queued)return;
   const p=queued,ticket=epoch,check=current(ticket);const selected=p.candidates.filter(c=>ids.includes(c.id)).map(c=>art?c:({...c,art:undefined}));if(selected.length!==ids.length||selected.length>32)return;queued=null;setPending(null);working=true;setBusy(true);
   try{await approveDetectionRequest(p.request,p.sender,{playerId:p.playerId,playerName:p.playerName,observerName:p.observerName},selected,check);if(check())clear("sent");}
   catch{fail(ticket);}
  };
  actions.current={request:(id,g)=>void request(id,g),approve:(ids,art)=>void approve(ids,art),cancel:()=>clear()};
  const onMessage=async(raw:unknown,sender:string)=>{
   if(!live||working)return;
   if(gm){
    const packet=parseDetectionRequest(raw);
    if(!packet||packet.context.system!==system||queued||packet.context.playerConnection!==sender||packet.context.room!==room)return;
    working=true;const ticket=epoch,check=current(ticket);
    try{
     const identity=await validateRequest(packet,sender,check);
     const candidates=await listMaskedDetectionCandidates(packet,sender,check);
     if(!check()||!replay.accept(packet.context))return;
     queued={request:packet,sender,...identity,candidates};setApproved([]);setShareArt(false);setPending(queued);setStatus("review");arm(packet.context);
    }catch{/* unauthenticated requests are ignored */}
    finally{if(check())working=false;}
   }else{
    const p=waiting,envelope=parseDetectionEnvelope(raw);
    if(!p||!envelope||sender!==p.context.gmConnection||envelope.context.request!==p.context.request)return;
    // Consume this request before awaiting: duplicates cannot decrypt twice.
    waiting=null;working=true;const ticket=epoch,check=current(ticket);
    try{
     await validateResponse(p.context,sender,check);
     const value=await openDetectionBrief(envelope,p.context,p.key.privateKey);
     await validateResponse(p.context,sender,check);
     if(!value||!check())throw Error("invalid");
     setBrief({observer:p.context.observer,expires:p.context.issued+DETECTION_TTL_MS,brief:value,request:p.context.request,context:p.context});setStatus("received");arm(p.context);
    }catch{fail(ticket);}
    finally{if(check()){working=false;setBusy(false);}}
   }
  };
  const offs=[
   OBR.broadcast.onMessage(DETECTION_TRANSPORT_CHANNEL,e=>void onMessage(e.data,e.connectionId)),
   subscribeSceneReady(()=>clear("changed")),
   subscribeSceneItems(()=>{if(working||queued||waiting||expiry!==undefined)clear("changed");}),
   subscribeRoomMetadata(()=>{if(working||queued||waiting||expiry!==undefined)clear("changed");}),
   subscribeSceneMetadata(()=>{if(working||queued||waiting||expiry!==undefined)clear("changed");}),
   OBR.scene.grid.onChange(()=>{if(working||queued||waiting||expiry!==undefined)clear("changed");}),
   subscribePlayerChange(p=>{const s=JSON.stringify([p.id,p.connectionId,p.role]);if(selfSignature&&s!==selfSignature)clear("changed");selfSignature=s;}),
   OBR.party.onChange(players=>{const s=JSON.stringify(players.map(p=>[p.id,p.connectionId,p.role,p.name]).sort());if(partySignature&&s!==partySignature)clear("changed");partySignature=s;setGms(players.filter(p=>p.role==="GM").map(p=>({id:p.connectionId,name:p.name})));})
  ];
  const storage=(e:StorageEvent)=>{if(gm&&(e.key===DETECTION_SIGNAL||e.key===null)&&(queued||working))clear("changed");};
  window.addEventListener("storage",storage);
  const hide=()=>{if(document.visibilityState==="hidden"){clear("changed");setEnabled(false);}};
  document.addEventListener("visibilitychange",hide);
  window.addEventListener("pagehide",hide);
  void refreshParty();
  void Promise.all([OBR.player.getId(),OBR.player.getConnectionId(),OBR.player.getRole()]).then(([id,connection,role])=>{if(live)selfSignature=JSON.stringify([id,connection,role]);}).catch(()=>{if(live)clear("failed");});
  return()=>{live=false;epoch++;queued=null;waiting=null;if(expiry!==undefined)clearTimeout(expiry);actions.current=null;offs.forEach(off=>off());window.removeEventListener("storage",storage);document.removeEventListener("visibilitychange",hide);window.removeEventListener("pagehide",hide);};
 },[enabled,gm,system,obr.isAvailable,obr.isReady]);
 const own=characters.some(c=>c.id===observer),target=gms.some(c=>c.id===recipient);
 const selectedObserver=own?observer:characters.length===1?characters[0].id:"",selectedGM=target?recipient:gms.length===1?gms[0].id:"";
 const shown=enabled&&!gm&&obr.isAvailable&&obr.isReady&&brief?.context.gmConnection===selectedGM?detectionBriefForObserver(brief,selectedObserver,characters):null;
 return <section className="env-item">
  <EnvironmentDisclosure label={tr("title")} onOpenChange={open=>{if(!open){actions.current?.cancel();setEnabled(false);}}}>
   <small>{tr("help")}</small>
   <label><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/>{tr("enable")}</label>
   {enabled&&<>
    {gm?<>{pending?<div className="env-item"><p>{tr("review")} : <strong>{pending.playerName}</strong> · {pending.observerName}</p><small>{tr("verify")}</small>
     {pending.candidates.length>0&&<div className="env-item"><strong>{tr("maskedTitle")}</strong><small>{tr("maskedHelp")}</small>
      {pending.candidates.map(c=><label key={c.id}><input type="checkbox" checked={approved.includes(c.id)} disabled={busy||approved.length>=32&&!approved.includes(c.id)} onChange={e=>setApproved(old=>e.target.checked?[...old,c.id]:old.filter(id=>id!==c.id))}/>{c.name} · {tr(c.state==="observed"?"maskedObserved":"maskedHidden")}</label>)}
      <small>{approved.length}/32</small>
      {pending.candidates.some(c=>c.art&&approved.includes(c.id))&&<><label><input type="checkbox" checked={shareArt} onChange={e=>setShareArt(e.target.checked)}/>{tr("shareArt")}</label><small>{tr("shareArtHelp")}</small></>}</div>}
     <button type="button" disabled={busy} onClick={()=>actions.current?.approve(approved,shareArt)}>{tr("approve")}</button><button type="button" onClick={()=>actions.current?.cancel()}>{tr("cancel")}</button></div>:<p>{tr("listen")}</p>}</>:<>
     <label>{tr("observer")} <select disabled={busy||status==="waiting"} value={selectedObserver} onChange={e=>{actions.current?.cancel();setObserver(e.target.value);}}><option value="">{tr("choose")}</option>{characters.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
     <label>{tr("gm")} <select disabled={busy||status==="waiting"} value={selectedGM} onChange={e=>{actions.current?.cancel();setRecipient(e.target.value);}}><option value="">{tr("choose")}</option>{gms.map(c=><option key={c.id} value={c.id}>{c.name} ({gms.filter(g=>g.name===c.name).length>1?c.id.slice(-6):tr("online")})</option>)}</select></label>
     <button type="button" disabled={!selectedObserver||!selectedGM||busy||status==="waiting"} onClick={()=>actions.current?.request(selectedObserver,selectedGM)}>{tr("request")}</button>
     <button type="button" onClick={()=>actions.current?.cancel()}>{tr("cancel")}</button>
     {shown&&<div key={shown.request}><EnvironmentDetectionMarkers brief={shown.brief}/><EnvironmentDetectionMap context={shown.context} brief={shown.brief}/></div>}
    </>}
    {status&&<p role="status">{tr(status)}</p>}
   </>}
  </EnvironmentDisclosure>
 </section>;
}
