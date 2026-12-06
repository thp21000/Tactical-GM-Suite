// Versioned public-only transport. No private project crosses this boundary.
import type {PublicCalendarTodaySnapshot} from "./publicSnapshot";
export const MAX_RAW_BYTES=256*1024;
export const CHUNK_BYTES=9000;
export const MAX_CHUNKS=16;
export type CalendarIndex={schemaVersion:2;revision:number;digest:string;dateLabel?:string;available:boolean};
export type CalendarChunk={type:"calendar-public-chunk-v2";roomId:string;revision:number;digest:string;encoding:"gzip"|"plain";part:number;total:number;data:string};
export type CalendarRequest={type:"calendar-public-request-v2";roomId:string;revision:number;digest:string};
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const digestValid=(v:unknown)=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
const revisionValid=(v:unknown)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0;
export function isCalendarIndex(v:unknown):v is CalendarIndex{
 return object(v)&&v.schemaVersion===2&&revisionValid(v.revision)&&digestValid(v.digest)&&typeof v.available==="boolean"&&(v.dateLabel===undefined||typeof v.dateLabel==="string"&&v.dateLabel.length<=256);
}
export function isCalendarRequest(v:unknown):v is CalendarRequest{
 return object(v)&&v.type==="calendar-public-request-v2"&&typeof v.roomId==="string"&&v.roomId.length<=256&&revisionValid(v.revision)&&digestValid(v.digest);
}
export function isCalendarChunk(v:unknown):v is CalendarChunk{
 return object(v)&&v.type==="calendar-public-chunk-v2"&&typeof v.roomId==="string"&&v.roomId.length<=256&&revisionValid(v.revision)&&digestValid(v.digest)&&(v.encoding==="gzip"||v.encoding==="plain")&&typeof v.part==="number"&&Number.isInteger(v.part)&&typeof v.total==="number"&&Number.isInteger(v.total)&&v.total>=1&&v.total<=MAX_CHUNKS&&v.part>=0&&v.part<v.total&&typeof v.data==="string"&&v.data.length<=CHUNK_BYTES*4/3&&v.data.length%4===0&&/^[A-Za-z0-9+/]*={0,2}$/.test(v.data);
}
export const snapshotText=(snapshot:PublicCalendarTodaySnapshot)=>JSON.stringify({...snapshot,revision:0,updatedAt:0});
export async function hashText(text:string){
 const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
}
async function readBounded(stream:ReadableStream<Uint8Array>,limit:number):Promise<Uint8Array<ArrayBuffer>>{
 const reader=stream.getReader(),pieces:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(value){size+=value.byteLength;if(size>limit){await reader.cancel();throw Error("calendarTransportSize");}pieces.push(value);}}}finally{reader.releaseLock();}
 const result=new Uint8Array(size);let offset=0;for(const p of pieces){result.set(p,offset);offset+=p.length;}return result;
}
const encode=(bytes:Uint8Array)=>btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(""));
const decode=(value:string)=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
export async function encodeSnapshot(text:string){
 const raw=new TextEncoder().encode(text);
 if(raw.byteLength>MAX_RAW_BYTES)throw Error("calendarTransportSize");
 let bytes=raw,encoding:"gzip"|"plain"="plain";
 if(typeof CompressionStream!=="undefined"){
  const gz=await readBounded(new Blob([raw]).stream().pipeThrough(new CompressionStream("gzip")),MAX_RAW_BYTES+1024);
  if(gz.length<raw.length){bytes=gz;encoding="gzip";}
 }
 if(bytes.length>MAX_CHUNKS*CHUNK_BYTES)throw Error("calendarTransportSize");
 const parts:string[]=[];for(let i=0;i<bytes.length;i+=CHUNK_BYTES)parts.push(encode(bytes.subarray(i,i+CHUNK_BYTES)));
 return {encoding,parts};
}
export async function decodeSnapshot(parts:string[],encoding:"gzip"|"plain"){
 if(!parts.length||parts.length>MAX_CHUNKS||parts.some(p=>p.length>CHUNK_BYTES*4/3))throw Error("calendarTransportSize");
 const decoded=parts.map(decode),length=decoded.reduce((n,b)=>n+b.length,0);
 if(length>CHUNK_BYTES*MAX_CHUNKS)throw Error("calendarTransportSize");
 const bytes=new Uint8Array(length);let i=0;for(const p of decoded){bytes.set(p,i);i+=p.length;}
 const raw=encoding==="gzip"?await readBounded(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),MAX_RAW_BYTES):bytes;
 if(raw.byteLength>MAX_RAW_BYTES)throw Error("calendarTransportSize");
 return new TextDecoder("utf-8",{fatal:true}).decode(raw);
}
export function matchesIndex(chunk:CalendarChunk,index:CalendarIndex,roomId:string){
 return index.available&&chunk.roomId===roomId&&chunk.revision===index.revision&&chunk.digest===index.digest;
}
export function makeIndex(snapshot:PublicCalendarTodaySnapshot,revision:number,digest:string,available:boolean):CalendarIndex{
 return {schemaVersion:2,revision,digest,available,...(snapshot.playerView.enabledTabs.today&&snapshot.playerView.today.showDate?{dateLabel:snapshot.formattedDate.slice(0,256)}:{})};
}
// A single transfer from a verified GM. Duplicates are ignored, inconsistent
// chunks are rejected and a new revision resets the entire assembly.
export class ChunkAssembly{
 private pieces=new Map<number,string>();
 readonly sender:string;
 readonly total:number;
 readonly encoding:"gzip"|"plain";
 constructor(sender:string,total:number,encoding:"gzip"|"plain"){this.sender=sender;this.total=total;this.encoding=encoding;}
 add(sender:string,chunk:CalendarChunk):string[]|null{
  if(sender!==this.sender||chunk.total!==this.total||chunk.encoding!==this.encoding)return null;
  const previous=this.pieces.get(chunk.part);if(previous!==undefined&&previous!==chunk.data){this.pieces.clear();return null;}
  this.pieces.set(chunk.part,chunk.data);
  if(this.pieces.size!==this.total)return null;
  return Array.from({length:this.total},(_,i)=>this.pieces.get(i)!);
 }
}
