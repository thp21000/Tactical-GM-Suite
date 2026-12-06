import OBR,{type Metadata} from "@owlbear-rodeo/sdk";
import {planRoomWrite,SUITE_TARGET_BYTES} from "../storage/roomBudget";
import {readPreferences} from "../storage/preferences";
import {translate} from "../../i18n/translate";
import {createScopedRead} from "./sdkLifecycle";
const reads=createScopedRead<Metadata>(()=>OBR.room.id,()=>OBR.room.getMetadata());
let queue:Promise<unknown>=Promise.resolve();
let lastWarnedBytes=0;
// Only share concurrent reads. Do not retain a stale cache across writes.
export function readRoomMetadata():Promise<Metadata>{
 if(!OBR.isAvailable||!OBR.isReady)return Promise.reject(Error("Owlbear not ready"));
 return reads.read();
}
export function writeRoomMetadata(update:Metadata):Promise<boolean>{return updateRoomMetadata(()=>update);}
export function updateRoomMetadata(transform:(current:Metadata)=>Metadata,assertScope?:()=>void):Promise<boolean>{
 const roomId=OBR.room.id;
 const work=async()=>{
  if(!OBR.isAvailable||!OBR.isReady||OBR.room.id!==roomId)throw Error("Owlbear not ready");
  if(await OBR.player.getRole()!=="GM")throw Error("gmOnly");
  if(OBR.room.id!==roomId)throw Error("roomMismatch");
  assertScope?.();
  // Fresh read inside the lock. Other extensions/remote GMs cannot be locked
  // by this client; the SDK remains the ultimate quota authority.
  const current=await OBR.room.getMetadata();
  if(OBR.room.id!==roomId)throw Error("roomMismatch");
  assertScope?.();
  const {patch,usage}=planRoomWrite(current,transform(current));
  if(!Object.keys(patch).length)return false;
  if(usage.suite>SUITE_TARGET_BYTES&&usage.suite!==lastWarnedBytes){lastWarnedBytes=usage.suite;console.debug("[TGM room budget]",usage.suite,"bytes");}
  if(await OBR.player.getRole()!=="GM")throw Error("gmOnly");
  if(OBR.room.id!==roomId)throw Error("roomMismatch");
  assertScope?.();
  reads.invalidate();
  try{await OBR.room.setMetadata(patch);}
  finally{reads.invalidate();}
  return true;
 };
 const run=()=>typeof navigator!=="undefined"&&navigator.locks?
  navigator.locks.request("tgm-suite:room-write:"+roomId,work):work();
 const next=queue.catch(()=>undefined).then(run);
 queue=next;
 return next.catch(error=>{
  if(error instanceof Error&&error.message==="roomQuota"){
   void OBR.notification.show(translate(readPreferences().language,"storageAudit.roomQuota"),"ERROR").catch(()=>undefined);
  }
  throw error;
 });
}
