import type {LootCategory,LootRarity,ValidatedRollSummary,ValidatedRollSummaryItem} from "./vendor/types";
export const LOOT_BROADCAST_MAX_BYTES=15000;
export const LOOT_MAX_ITEMS=200;
const MAX_AGE=5*60*1000;
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const text=(x:unknown,max:number):x is string=>typeof x==="string"&&x.length<=max;
export function safeLootUrl(value:unknown):string{
 if(typeof value!=="string")return "";
 const trimmed=value.trim();
 if(!trimmed||trimmed.length>2048||/[\u0000-\u001f\u007f]/.test(trimmed))return "";
 try{const parsed=new URL(trimmed);return (parsed.protocol==="https:"||parsed.protocol==="http:")&&!parsed.username&&!parsed.password?trimmed:"";}catch{return "";}
}
export function csvSafeText(value:string|number):string{
 const s=String(value??"");
 // Spreadsheet formulas in text fields must not execute upon opening CSV.
 return typeof value==="string"&&/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(s)?"'"+s:s;
}
export function publicLootSummary(summary:ValidatedRollSummary):ValidatedRollSummary{
 return {tableId:summary.tableId,tableName:summary.tableName,validatedAt:summary.validatedAt,validatedBy:summary.validatedBy??null,
 items:summary.items.map(i=>({name:i.name,url:safeLootUrl(i.url),level:i.level,category:i.category,rarity:i.rarity}))};
}
export function createLootBroadcast(summary:ValidatedRollSummary,roomId:string,id:string){
 const message={type:"validated-roll-v2",version:2,roomId,id,payload:publicLootSummary(summary)};
 if(!parseLootBroadcast(message,roomId,Date.now()))throw Error("lootBroadcastInvalid");
 return message;
}
export function parseLootBroadcast(value:unknown,roomId:string,now:number):{id:string;summary:ValidatedRollSummary}|undefined{
 if(!record(value)||value.type!=="validated-roll-v2"||value.version!==2||value.roomId!==roomId||!text(value.id,128)||!value.id||!record(value.payload))return;
 const p=value.payload;
 if(!text(p.tableId,256)||!text(p.tableName,512)||!text(p.validatedAt,64)||p.validatedBy!=null&&!text(p.validatedBy,256)||!Array.isArray(p.items)||p.items.length>LOOT_MAX_ITEMS)return;
 const time=Date.parse(p.validatedAt);if(!Number.isFinite(time)||Math.abs(now-time)>MAX_AGE)return;
 const items:ValidatedRollSummaryItem[]=[];
 for(const i of p.items){
  if(!record(i)||!text(i.name,512)||!text(i.url,2048)||typeof i.level!=="number"||!Number.isFinite(i.level)||!text(i.category,128)||!text(i.rarity,128))return;
  items.push({name:i.name,url:safeLootUrl(i.url),level:i.level,category:i.category as LootCategory,rarity:i.rarity as LootRarity});
 }
 // Bound the actual received JSON, including ignored fields.
 try{if(new TextEncoder().encode(JSON.stringify(value)).byteLength>LOOT_BROADCAST_MAX_BYTES)return;}catch{return;}
 return {id:value.id,summary:{tableId:p.tableId,tableName:p.tableName,validatedAt:p.validatedAt,validatedBy:typeof p.validatedBy==="string"?p.validatedBy:null,items}};
}
export function createLootReceiveGuard(){
 const seen=new Map<string,number>();let last=-Infinity;
 return (sender:string,id:string,now:number)=>{
  for(const [key,expires] of seen)if(expires<=now)seen.delete(key);
  const key=JSON.stringify([sender,id]);if(seen.has(key)||now-last<750)return false;
  seen.set(key,now+MAX_AGE);last=now;
  while(seen.size>512){const first=seen.keys().next().value;if(first===undefined)break;seen.delete(first);}
  return true;
 };
}
