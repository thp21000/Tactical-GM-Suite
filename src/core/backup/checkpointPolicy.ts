export type CheckpointKind="manual"|"automatic"|"pre-import";
export type RecoveryStatus="pending"|"failed"|"complete";
export type RetentionRow={id:string;roomId:string;createdAt:string;bytes:number;kind?:CheckpointKind;recovery?:RecoveryStatus;fingerprint?:string};
export const AUTOMATIC_INTERVAL_MS=15*60*1000;
export const MAX_ARCHIVE_BYTES=50*1024*1024;
export const MAX_CHECKPOINT_BYTES=25*1024*1024;
export const protectedRecovery=(row:RetentionRow)=>row.recovery==="pending"||row.recovery==="failed";
const newest=(a:RetentionRow,b:RetentionRow)=>b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id);
const day=(date:string)=>date.slice(0,10);
function week(date:string){
 const d=new Date(date);d.setUTCHours(0,0,0,0);d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return d.toISOString().slice(0,10);
}
export function planRetention(existing:RetentionRow[],incoming:RetentionRow,budget=MAX_ARCHIVE_BYTES){
 const all=[...existing,incoming],own=all.filter(x=>x.roomId===incoming.roomId).sort(newest);
 const keep=new Set<string>([incoming.id]);
 for(const x of own.filter(protectedRecovery))keep.add(x.id);
 const auto=own.filter(x=>x.kind==="automatic");
 for(const x of own.filter(x=>x.kind!=="automatic"&&!protectedRecovery(x)).slice(0,8))keep.add(x.id);
 for(const x of auto.slice(0,12))keep.add(x.id);
 for(const [bucket,max] of [[day,7],[week,4]] as const){
  const seen=new Set<string>();
  for(const x of auto){const k=bucket(x.createdAt);if(seen.has(k))continue;if(seen.size>=max)break;seen.add(k);keep.add(x.id);}
 }
 const remove=new Set(own.filter(x=>!keep.has(x.id)).map(x=>x.id));
 let total=all.filter(x=>!remove.has(x.id)).reduce((n,x)=>n+x.bytes,0);
 // Reduce only automatic history in this room under pressure. Never evict
 // unresolved recovery checkpoints or another room's records.
 for(const x of [...auto].reverse()){
  if(total<=budget)break;
  if(x.id===incoming.id||protectedRecovery(x)||remove.has(x.id))continue;
  remove.add(x.id);total-=x.bytes;
 }
 return {remove:[...remove],fits:total<=budget,total};
}
function canonical(value:unknown):unknown{
 if(Array.isArray(value))return value.map(canonical);
 if(value&&typeof value==="object")return Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonical(v)]));
 return value;
}
export function snapshotContent(backup:{createdAt:string;local:Record<string,unknown>;tokens:{id:string}[];sceneAnchors:string[]}){
 const {createdAt:_date,local,tokens,sceneAnchors,...rest}=backup;
 // UI-only navigation and scroll state do not trigger automatic history.
 const data=Object.fromEntries(Object.entries(local).filter(([k])=>!k.includes("/ui-v1/")&&!k.startsWith("tgm-loot-tables-ui-state-")&&!k.startsWith("tgm-loot-room-state:")));
 return JSON.stringify(canonical({...rest,local:data,tokens:[...tokens].sort((a,b)=>a.id.localeCompare(b.id)),sceneAnchors:[...sceneAnchors].sort()}));
}
export async function fingerprintBackup(backup:Parameters<typeof snapshotContent>[0]){
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(snapshotContent(backup)));
 return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("");
}
