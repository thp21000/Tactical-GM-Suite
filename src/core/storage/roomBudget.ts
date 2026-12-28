// Owlbear's room quota is shared with every extension. Use a conservative
// decimal interpretation of the documented "under 16 kB" limit.
export const ROOM_LIMIT_BYTES=16000;
export const SUITE_TARGET_BYTES=4000;
export const SUITE_PREFIX="fr.quentin.tactical-gm-suite/";
export type StorageModule="core"|"stats"|"initiative"|"range"|"calendar"|"loot"|"other";
export type JsonMetadata=Record<string,unknown>;
const utf8=new TextEncoder();
export function jsonBytes(value:unknown):number{
 const json=JSON.stringify(value);
 return json===undefined?0:utf8.encode(json).byteLength;
}
export function roomModule(key:string):StorageModule{
 if(!key.startsWith(SUITE_PREFIX))return "other";
 const suffix=key.slice(SUITE_PREFIX.length);
 if(suffix.startsWith("calendar/"))return "calendar";
 if(suffix.startsWith("loot/"))return "loot";
 if(suffix.startsWith("stat"))return "stats";
 if(suffix.startsWith("initiative"))return "initiative";
 if(suffix.startsWith("range"))return "range";
 return "core";
}
export function externalRoomEntries(metadata:JsonMetadata){
 return Object.entries(metadata).filter(([key,value])=>!key.startsWith(SUITE_PREFIX)&&value!==undefined).map(([key,value])=>({key,bytes:jsonBytes({[key]:value})-2})).sort((a,b)=>b.bytes-a.bytes||a.key.localeCompare(b.key));
}
export function roomUsage(metadata:JsonMetadata){
 const groups:Record<StorageModule,number>={core:0,stats:0,initiative:0,range:0,calendar:0,loot:0,other:0};
 for(const [key,value] of Object.entries(metadata)){
  if(value===undefined)continue;
  // Attribute each entry's UTF-8 bytes, excluding outer braces and commas.
  groups[roomModule(key)]+=jsonBytes({[key]:value})-2;
 }
 const total=jsonBytes(metadata);
 const suite=jsonBytes(Object.fromEntries(Object.entries(metadata).filter(([k])=>k.startsWith(SUITE_PREFIX))));
 return {total,suite,groups,overhead:Math.max(0,total-Object.values(groups).reduce((a,b)=>a+b,0)),limit:ROOM_LIMIT_BYTES,target:SUITE_TARGET_BYTES};
}
export function planRoomWrite(current:JsonMetadata,update:JsonMetadata){
 const patch:JsonMetadata={};
 const next={...current};
 for(const [key,value] of Object.entries(update)){
  if(!key.startsWith(SUITE_PREFIX))throw Error("roomKey");
  // Undefined is the legacy SDK deletion marker. Budget conservatively:
  // do not assume deletion frees space until a subsequent SDK read confirms it.
  if(value===undefined){
   if(Object.prototype.hasOwnProperty.call(current,key))patch[key]=undefined;
   continue;
  }
  const normalized=JSON.parse(JSON.stringify(value));
  if(JSON.stringify(current[key])===JSON.stringify(normalized))continue;
  patch[key]=normalized;next[key]=normalized;
 }
 const usage=roomUsage(next);
 if(Object.keys(patch).length&&usage.total>=ROOM_LIMIT_BYTES)throw Error("roomQuota");
 return {patch,usage};
}
