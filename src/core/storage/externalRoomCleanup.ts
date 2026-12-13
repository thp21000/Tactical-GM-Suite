import {SUITE_PREFIX,ROOM_LIMIT_BYTES,jsonBytes,type JsonMetadata} from "./roomBudget.ts";
const FORMAT="tgm-external-room-metadata";
const safeKey=(k:string)=>!!k&&!k.startsWith(SUITE_PREFIX)&&!["__proto__","prototype","constructor"].includes(k);
export function externalBackup(roomId:string,current:JsonMetadata,keys:readonly string[]){
 if(!roomId||!keys.length||keys.some(k=>!safeKey(k)||!Object.prototype.hasOwnProperty.call(current,k)||current[k]===undefined))throw Error("externalInvalid");
 return {format:FORMAT,version:1,roomId,entries:Object.fromEntries([...new Set(keys)].map(k=>[k,JSON.parse(JSON.stringify(current[k]))]))};
}
export function externalDeletePatch(current:JsonMetadata,backup:ReturnType<typeof externalBackup>){
 const keys=Object.keys(backup.entries);
 if(!keys.length||keys.some(k=>!safeKey(k)||!Object.prototype.hasOwnProperty.call(current,k)||JSON.stringify(current[k])!==JSON.stringify(backup.entries[k])))throw Error("externalChanged");
 return Object.fromEntries(keys.map(k=>[k,undefined]));
}
export function externalRestorePatch(raw:unknown,roomId:string,current:JsonMetadata){
 if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("externalInvalid");
 const b=raw as Record<string,unknown>;
 if(b.format!==FORMAT||b.version!==1||b.roomId!==roomId||!b.entries||typeof b.entries!=="object"||Array.isArray(b.entries))throw Error("externalInvalid");
 const entries=b.entries as JsonMetadata,keys=Object.keys(entries);
 if(!keys.length||keys.some(k=>!safeKey(k)||Object.prototype.hasOwnProperty.call(current,k)))throw Error("externalChanged");
 if(jsonBytes({...current,...entries})>=ROOM_LIMIT_BYTES)throw Error("roomQuota");
 return entries;
}
