import {subscribeRoomMetadata} from "../../../../core/obr/sdkEvents";
import OBR from "@owlbear-rodeo/sdk";
import {readRoomMetadata,writeRoomMetadata} from "../../../../core/obr/roomGateway";
import type {CalendarProject} from "../domain/types";
import {createPublicCalendarTodaySnapshot,isPublicCalendarTodaySnapshot,type PublicCalendarTodaySnapshot} from "./publicSnapshot";
import {isCalendarIndex,isCalendarChunk,isCalendarRequest,makeIndex,snapshotText,hashText,encodeSnapshot,decodeSnapshot,matchesIndex,ChunkAssembly,MAX_RAW_BYTES,type CalendarIndex,type CalendarChunk,type CalendarRequest} from "./publicTransport";
export type {PublicCalendarTodaySnapshot} from "./publicSnapshot";
const INDEX="fr.quentin.tactical-gm-suite/calendar/publicIndex";
export const PUBLIC_SNAPSHOT_KEY="fr.quentin.tactical-gm-suite/calendar/publicSnapshotLatest";
const REQUEST="fr.quentin.tactical-gm-suite/calendar/request-v2";
const RESPONSE="fr.quentin.tactical-gm-suite/calendar/response-v2";
const cacheKey=(roomId:string)=>"tgm-calendar.publicSnapshot.cache.v2."+roomId;
type Published={roomId:string;index:CalendarIndex;wire:Awaited<ReturnType<typeof encodeSnapshot>>|null};
let published:Published|undefined;
export async function publishIntegratedCalendar(project:CalendarProject):Promise<boolean>{
 if(!OBR.isAvailable||!OBR.isReady||await OBR.player.getRole()!=="GM")return false;
 const roomId=OBR.room.id,metadata=await readRoomMetadata();
 const snapshot=createPublicCalendarTodaySnapshot(project,0),text=snapshotText(snapshot),digest=await hashText(text);
 const old=metadata[INDEX],legacy=metadata[PUBLIC_SNAPSHOT_KEY];
 let wire:Published["wire"]=null;
 try{wire=await encodeSnapshot(text);}catch(error){console.warn("[TGM Calendar transport size]",error);}
 const same=isCalendarIndex(old)&&old.digest===digest&&old.available===!!wire;
 const revision=same?old.revision:Math.max(Date.now(),isCalendarIndex(old)?old.revision+1:0,isPublicCalendarTodaySnapshot(legacy)?legacy.revision+1:0);
 const index=makeIndex(snapshot,revision,digest,!!wire);
 if(OBR.room.id!==roomId||await OBR.player.getRole()!=="GM")return false;
 // Replace only the redundant public projection, never the private calendar.
 // null is an explicit small SDK metadata value, not an assumed deletion.
 // Keep the index and legacy replacement in one write.
 const next={...(!same?{[INDEX]:index}:{}),...(legacy!==undefined&&legacy!==null?{[PUBLIC_SNAPSHOT_KEY]:null}:{})};
 if(Object.keys(next).length)await writeRoomMetadata(next);
 published={roomId,index,wire};
 return Object.keys(next).length>0;
}
export function setupGmPublicResponder(){
 let active=true,running=false,lastSend=0;
 const stop=OBR.broadcast.onMessage(REQUEST,event=>{
  const request=event.data;
  if(!active||running||!isCalendarRequest(request)||!published||request.roomId!==published.roomId||request.revision!==published.index.revision||request.digest!==published.index.digest||!published.wire||Date.now()-lastSend<2500)return;
  const current=published;running=true;
  void (async()=>{
   try{
    if(await OBR.player.getRole()!=="GM"||OBR.room.id!==current.roomId)return;
    const peers=await OBR.party.getPlayers();
    if(!peers.some(p=>p.connectionId===event.connectionId))return;
    if(!current.wire)return;
    lastSend=Date.now();
    for(let part=0;part<current.wire.parts.length;part++){
     if(!active||published!==current||OBR.room.id!==current.roomId)return;
     const chunk:CalendarChunk={type:"calendar-public-chunk-v2",roomId:current.roomId,revision:current.index.revision,digest:current.index.digest,encoding:current.wire.encoding,part,total:current.wire.parts.length,data:current.wire.parts[part]};
     await OBR.broadcast.sendMessage(RESPONSE,chunk,{destination:"REMOTE"});
    }
   }catch(error){console.warn("[TGM Calendar response]",error);}finally{running=false;}
  })();
 });
 return ()=>{active=false;published=undefined;stop();};
}
export type PublicCalendarState={snapshot:PublicCalendarTodaySnapshot|null;index:CalendarIndex|null;waiting:boolean};
async function checkedSnapshot(text:string,index:CalendarIndex):Promise<PublicCalendarTodaySnapshot|null>{
 if(new TextEncoder().encode(text).byteLength>MAX_RAW_BYTES||await hashText(text)!==index.digest)return null;
 const parsed:unknown=JSON.parse(text);
 if(!isPublicCalendarTodaySnapshot(parsed)||!parsed.playerView||!parsed.weatherBiome)return null;
 return {...parsed,revision:index.revision,updatedAt:index.revision};
}
export function subscribePublicCalendar(roomId:string,callback:(state:PublicCalendarState)=>void){
 let active=true,index:CalendarIndex|null=null,assembly:ChunkAssembly|null=null,received=false,epoch=0,attempt=0,timer:ReturnType<typeof setTimeout>|undefined;
 let gmIds=new Set<string>(),signature="",metadataSeen=false,partySeen=false;
 const clear=()=>{if(timer!==undefined)clearTimeout(timer);timer=undefined;};
 const alive=()=>active&&OBR.room.id===roomId;
 const emit=(snapshot:PublicCalendarTodaySnapshot|null,waiting:boolean)=>{if(alive())callback({snapshot,index,waiting});};
 const request=()=>{
  clear();if(!alive()||!index?.available||received)return;
  if(attempt>=3){emit(null,false);return;}
  if(!gmIds.size){emit(null,false);return;}
  attempt++;assembly=null;
  const message:CalendarRequest={type:"calendar-public-request-v2",roomId,revision:index.revision,digest:index.digest};
  void OBR.broadcast.sendMessage(REQUEST,message,{destination:"REMOTE"}).catch(error=>console.warn("[TGM Calendar request]",error));
  timer=setTimeout(request,5000);
 };
 const accept=async(text:string,target:CalendarIndex,run:number)=>{
  try{
   const snapshot=await checkedSnapshot(text,target);
   if(!snapshot||!alive()||run!==epoch||index?.digest!==target.digest||index.revision!==target.revision)return false;
   received=true;clear();
   try{if(localStorage.getItem(cacheKey(roomId))!==text)localStorage.setItem(cacheKey(roomId),text);}catch(error){console.warn("[TGM Calendar cache]",error);}
   emit(snapshot,false);return true;
  }catch{return false;}
 };
 const apply=(metadata:Record<string,unknown>)=>{
  if(!alive())return;
  const next=metadata[INDEX],legacy=metadata[PUBLIC_SNAPSHOT_KEY];
  if(!isCalendarIndex(next)){
   const sig=isPublicCalendarTodaySnapshot(legacy)?"legacy:"+legacy.revision+":"+legacy.updatedAt:"empty";
   if(signature===sig)return;signature=sig;epoch++;clear();index=null;assembly=null;received=false;
   emit(isPublicCalendarTodaySnapshot(legacy)?legacy:null,false);return;
  }
  const sig=next.revision+":"+next.digest+":"+next.available;
  if(signature===sig)return;signature=sig;epoch++;clear();index=next;assembly=null;received=false;attempt=0;
  emit(null,next.available);
  const run=epoch;
  void (async()=>{
   if(!next.available){try{localStorage.removeItem(cacheKey(roomId));}catch{/* optional cache */}emit(null,false);return;}
   let cached:string|null=null;try{cached=localStorage.getItem(cacheKey(roomId));}catch{/* optional cache */}
   if(cached&&await accept(cached,next,run))return;
   if(alive()&&run===epoch&&!received){try{localStorage.removeItem(cacheKey(roomId));}catch{/* optional cache */}request();}
  })();
 };
 const stopRoom=subscribeRoomMetadata(metadata=>{metadataSeen=true;apply(metadata);});
 const updateParty=(players:Awaited<ReturnType<typeof OBR.party.getPlayers>>)=>{
  if(!alive())return;
  const next=new Set(players.filter(p=>p.role==="GM").map(p=>p.connectionId));
  const changed=[...next].some(id=>!gmIds.has(id))||next.size!==gmIds.size;gmIds=next;
  if(assembly&&!gmIds.has(assembly.sender))assembly=null;
  if(changed&&index?.available&&!received){attempt=0;request();}
 };
 const stopParty=OBR.party.onChange(players=>{partySeen=true;updateParty(players);});
 void OBR.party.getPlayers().then(players=>{if(!partySeen)updateParty(players);}).catch(()=>undefined);
 const stopResponse=OBR.broadcast.onMessage(RESPONSE,event=>{
  const chunk=event.data;
  if(!alive()||received||!index||!gmIds.has(event.connectionId)||!isCalendarChunk(chunk)||!matchesIndex(chunk,index,roomId))return;
  if(!assembly||assembly.sender!==event.connectionId)assembly=new ChunkAssembly(event.connectionId,chunk.total,chunk.encoding);
  const parts=assembly.add(event.connectionId,chunk);if(!parts)return;
  assembly=null;const target=index,run=epoch;
  void decodeSnapshot(parts,chunk.encoding).then(text=>accept(text,target,run)).catch(error=>console.warn("[TGM Calendar decode]",error));
 });
 void readRoomMetadata().then(metadata=>{if(!metadataSeen)apply(metadata);}).catch(()=>emit(null,false));
 return ()=>{active=false;epoch++;clear();stopRoom();stopParty();stopResponse();};
}
