import {SUITE_PREFIX,type JsonMetadata} from "./roomBudget.ts";
const FORMAT="tgm-external-scene-metadata";
export const externalSceneKey=(k:string)=>!!k&&!k.startsWith(SUITE_PREFIX)&&!["__proto__","prototype","constructor"].includes(k);
const own=(o:object,k:string)=>Object.prototype.hasOwnProperty.call(o,k);
function canonical(v:unknown):unknown{
 if(Array.isArray(v))return v.map(canonical);
 if(v!==null&&typeof v==="object")return Object.fromEntries(Object.entries(v).filter(([,x])=>x!==undefined).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,x])=>[k,canonical(x)]));
 return v;
}
const equal=(a:unknown,b:unknown)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const record=(v:unknown):v is JsonMetadata=>!!v&&typeof v==="object"&&!Array.isArray(v);
export function externalSceneAnchor(current:JsonMetadata,keys:readonly string[]){
 const omit=new Set(keys);
 return JSON.stringify(canonical(Object.fromEntries(Object.entries(current).filter(([k,v])=>!omit.has(k)&&v!==undefined))));
}
export async function sceneAnchorDigest(current:JsonMetadata,keys:readonly string[]){
 const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(externalSceneAnchor(current,keys)));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
}
export function externalSceneBackup(roomId:string,current:JsonMetadata,keys:readonly string[],anchor:string){
 if(!roomId||!keys.length||!/^[a-f0-9]{64}$/.test(anchor)||keys.some(k=>!externalSceneKey(k)||!own(current,k)||current[k]===undefined))throw Error("invalid");
 return {format:FORMAT,version:1,roomId,anchor,entries:Object.fromEntries([...new Set(keys)].map(k=>[k,JSON.parse(JSON.stringify(current[k]))]))};
}
export function parseExternalSceneBackup(raw:unknown,roomId:string){
 if(!record(raw)||raw.format!==FORMAT||raw.version!==1||raw.roomId!==roomId||typeof raw.anchor!=="string"||!/^[a-f0-9]{64}$/.test(raw.anchor)||!record(raw.entries))throw Error("invalid");
 const entries=raw.entries,keys=Object.keys(entries);
 if(!keys.length||keys.some(k=>!externalSceneKey(k)||entries[k]===undefined))throw Error("invalid");
 return {format:FORMAT,version:1,roomId,anchor:raw.anchor,entries};
}
export function externalSceneDeletePatch(current:JsonMetadata,backup:ReturnType<typeof externalSceneBackup>,anchor:string){
 const keys=Object.keys(backup.entries);
 if(anchor!==backup.anchor||!keys.length||keys.some(k=>!externalSceneKey(k)||!own(current,k)||!equal(current[k],backup.entries[k])))throw Error("changed");
 return Object.fromEntries(keys.map(k=>[k,undefined]));
}
export function externalSceneRestorePatch(current:JsonMetadata,raw:unknown,roomId:string,anchor:string){
 const backup=parseExternalSceneBackup(raw,roomId);
 if(anchor!==backup.anchor)throw Error("changed");
 const keys=Object.keys(backup.entries);
 if(keys.some(k=>own(current,k)&&current[k]!==undefined&&!equal(current[k],backup.entries[k])))throw Error("changed");
 return Object.fromEntries(keys.filter(k=>current[k]===undefined).map(k=>[k,backup.entries[k]]));
}
