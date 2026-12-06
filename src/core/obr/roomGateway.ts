import OBR,{type Metadata} from "@owlbear-rodeo/sdk";
import {planRoomWrite,SUITE_TARGET_BYTES} from "../storage/roomBudget";
import {readPreferences} from "../storage/preferences";
import {translate} from "../../i18n/translate";
let pendingRead:Promise<Metadata>|undefined;
let queue:Promise<unknown>=Promise.resolve();
let lastWarnedBytes=0;
// Only share concurrent reads. Do not retain a stale cache across writes.
export function readRoomMetadata():Promise<Metadata>{
 if(!OBR.isAvailable||!OBR.isReady)return Promise.reject(Error("Owlbear not ready"));
 if(pendingRead)return pendingRead;
 const request=OBR.room.getMetadata();
 pendingRead=request;
 void request.finally(()=>{if(pendingRead===request)pendingRead=undefined;}).catch(()=>undefined);
 return request;
}
export function writeRoomMetadata(update:Metadata):Promise<boolean>{return updateRoomMetadata(()=>update);}
export function updateRoomMetadata(transform:(current:Metadata)=>Metadata):Promise<boolean>{
 const roomId=OBR.room.id;
 const work=async()=>{
  if(!OBR.isAvailable||!OBR.isReady||OBR.room.id!==roomId)throw Error("Owlbear not ready");
  if(await OBR.player.getRole()!=="GM")throw Error("gmOnly");
  // Fresh read inside the lock. Other extensions/remote GMs cannot be locked
  // by this client; the SDK remains the ultimate quota authority.
  const current=await OBR.room.getMetadata();
  const {patch,usage}=planRoomWrite(current,transform(current));
  if(!Object.keys(patch).length)return false;
  if(usage.suite>SUITE_TARGET_BYTES&&usage.suite!==lastWarnedBytes){lastWarnedBytes=usage.suite;console.debug("[TGM room budget]",usage.suite,"bytes");}
  if(OBR.room.id!==roomId||await OBR.player.getRole()!=="GM")throw Error("gmOnly");
  await OBR.room.setMetadata(patch);
  pendingRead=undefined;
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
