import {readRoomMetadata,updateRoomMetadata} from "../../../core/obr/roomGateway";
import OBR from "@owlbear-rodeo/sdk";
import {ROOM_METADATA_KEYS} from "../../../core/constants/ids";
import {modifyLocalDocument,readLocalDocument,saveCheckpoint} from "../../../core/storage/localDatabase";
import {backupLockName} from "../../../core/backup/automaticBackup";
import {reachLibraryKey,reachLibrarySignal,reachLibraryField,normalizeReachLibraryDocument,ensureReachLibraryDocument,compactReachRoom,hasLegacyReachLibrary,hasReachLibraryMarker,checkedReachCategories,type ReachLibraryDocument} from "./reachLibraryDocument";
import type {ReachCategory} from "./reachModel";
import type {GameSystemPreference} from "../../../core/config/appOptions";
const KEY=ROOM_METADATA_KEYS.RANGE_STATE;
const notify=(roomId:string)=>{try{localStorage.setItem(reachLibrarySignal(roomId),crypto.randomUUID());}catch(error){console.warn("[Reach library signal]",error);}};
async function requireGm(roomId:string){
 if(!OBR.isAvailable||!OBR.isReady||OBR.room.id!==roomId||await OBR.player.getRole()!=="GM")throw Error("gmOnly");
}
let queue:Promise<unknown>=Promise.resolve();
function serialized<T>(roomId:string,work:()=>Promise<T>):Promise<T>{
 const run=()=>typeof navigator!=="undefined"&&navigator.locks?navigator.locks.request(backupLockName(roomId),work):work();
 const next=queue.catch(()=>undefined).then(run);queue=next;return next;
}
export async function readStoredReachLibrary(roomId:string){
 await requireGm(roomId);
 const raw=await readLocalDocument<unknown>(reachLibraryKey(roomId));
 await requireGm(roomId);
 return raw===undefined?undefined:normalizeReachLibraryDocument(raw);
}
async function initialize(roomId:string){
 await requireGm(roomId);
 const raw=(await readRoomMetadata())[KEY];
 const existing=await readStoredReachLibrary(roomId);
 const doc=existing===undefined?await modifyLocalDocument<ReachLibraryDocument>(reachLibraryKey(roomId),current=>ensureReachLibraryDocument(current,raw)):ensureReachLibraryDocument(existing,raw);
 await requireGm(roomId);
 if(hasLegacyReachLibrary(raw)||!hasReachLibraryMarker(raw)){
  if(hasLegacyReachLibrary(raw)){
   const {collectBackup}=await import("../../../core/backup/backupService");
   const checkpoint=await collectBackup("range");
   if(checkpoint.roomId!==roomId)throw Error("roomMismatch");
   await saveCheckpoint(checkpoint);
  }
  // Confirm the transaction committed before removing any shared catalog.
  // Read fresh inside the room gateway, retaining unrelated fields.
  await requireGm(roomId);
  await updateRoomMetadata(current=>({[KEY]:compactReachRoom(current[KEY],doc)}));
  notify(roomId);
 }
 return doc;
}
export function readReachLibrary(system:GameSystemPreference="PF2E"):Promise<ReachCategory[]>{
 if(!OBR.isReady)return Promise.reject(Error("Owlbear not ready"));
 const roomId=OBR.room.id;
 return serialized(roomId,async()=>(await initialize(roomId))[reachLibraryField(system)]);
}
export function subscribeReachLibrary(fn:(categories:ReachCategory[])=>void,system:GameSystemPreference="PF2E",onError?:(error:unknown)=>void){
 const roomId=OBR.room.id;
 let active=true,revision=0;
 const refresh=async()=>{
  const run=++revision;
  try{
   const next=await readReachLibrary(system);
   if(active&&run===revision&&OBR.room.id===roomId)fn(next);
  }catch(error){if(active&&run===revision)onError?.(error);}
 };
 const storage=(event:StorageEvent)=>{if(event.key===null||event.key===reachLibrarySignal(roomId))void refresh();};
 window.addEventListener("storage",storage);
 // A legacy client may still publish a catalog. Detect conflicts, but do
 // not subscribe to unrelated room updates or continuously rewrite them.
 let signature:string|undefined;
 const offRoom=OBR.room.onMetadataChange(metadata=>{
  const value=JSON.stringify(metadata[KEY]??null);
  if(value===signature)return;signature=value;
  void refresh();
 });
 return ()=>{active=false;revision++;offRoom();window.removeEventListener("storage",storage);};
}
export function mutateReachLibrary(change:(categories:ReachCategory[])=>ReachCategory[],system:GameSystemPreference="PF2E"):Promise<ReachCategory[]>{
 const roomId=OBR.room.id;
 return serialized(roomId,async()=>{
  await initialize(roomId);await requireGm(roomId);
  const field=reachLibraryField(system);
  const doc=await modifyLocalDocument<ReachLibraryDocument>(reachLibraryKey(roomId),current=>{
   const previous=normalizeReachLibraryDocument(current);
   return {...previous,[field]:checkedReachCategories(change(previous[field]))};
  });
  notify(roomId);
  return doc[field];
 });
}
// The restore service already holds the backup lock. Do not acquire it again.
export async function restoreLocalReachLibrary(roomId:string,value:unknown){
 if(value==null)return;
 await requireGm(roomId);
 const doc=normalizeReachLibraryDocument(value);
 await modifyLocalDocument<ReachLibraryDocument>(reachLibraryKey(roomId),()=>doc);
 notify(roomId);
}
export const REACH_LIBRARY_MODAL="fr.quentin.tactical-gm-suite/reach-library";
export async function openReachLibrary(){
 await requireGm(OBR.room.id);
 const url=new URL(import.meta.env.BASE_URL,window.location.origin);
 url.searchParams.set("view","reach-library");
 await OBR.modal.open({id:REACH_LIBRARY_MODAL,url:url.href,width:680,height:660});
}
