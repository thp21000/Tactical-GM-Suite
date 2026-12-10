// Small physical frames, bounded logical payload. This is transport
// fragmentation, not a second authority or a new persistent room key.
export const FRAME_BYTES=15000,MAX_LOGICAL_BYTES=512*1024,MAX_FRAMES=64;
const encoder=new TextEncoder();
export const wireBytes=(v:unknown)=>encoder.encode(JSON.stringify(v)).byteLength;
type Frame={v:1;type:"tavern-fragment";room:string;host:string;transfer:string;index:number;count:number;part:string;target?:string;request?:string};
type Route={room:string;host:string;target?:string;request?:string};
export function fragmentMessage(message:unknown,route:Route,transfer:string=crypto.randomUUID()):unknown[]{
 const json=JSON.stringify(message);if(encoder.encode(json).byteLength>MAX_LOGICAL_BYTES)throw Error("menuSize");
 if(wireBytes(message)<=FRAME_BYTES)return [message];
 const base={v:1 as const,type:"tavern-fragment" as const,...route,transfer};
 const parts:string[]=[];let offset=0;
 while(offset<json.length){
  let low=1,high=Math.min(json.length-offset,FRAME_BYTES),best=0;
  while(low<=high){const mid=(low+high)>>>1;const part=json.slice(offset,offset+mid);
   if(wireBytes({...base,index:MAX_FRAMES,count:MAX_FRAMES,part})<=FRAME_BYTES){best=mid;low=mid+1;}else high=mid-1;
  }
  if(!best||parts.length>=MAX_FRAMES)throw Error("menuSize");parts.push(json.slice(offset,offset+best));offset+=best;
 }
 return parts.map((part,index)=>({...base,index,count:parts.length,part}));
}
const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const text=(v:unknown):v is string=>typeof v==="string"&&v.length>0&&v.length<=128;
const id=(v:unknown):v is string=>text(v)&&/^[A-Za-z0-9_-]+$/.test(v);
type Assembly={count:number;parts:Map<number,string>;chars:number;expires:number;target?:string;request?:string};
export function createFrameReceiver(){
 const pending=new Map<string,Assembly>();
 return {clear:()=>pending.clear(),receive(raw:unknown,room:string,sender:string,route?:{target:string;request:string},now=Date.now()):unknown{
  if(!rec(raw))return;
  if(raw.type!=="tavern-fragment"){try{return wireBytes(raw)<=FRAME_BYTES?raw:undefined;}catch{return;}}
  try{
   if(raw.v!==1||raw.room!==room||raw.host!==sender||!id(raw.transfer)||typeof raw.index!=="number"||typeof raw.count!=="number"||!Number.isInteger(raw.index)||!Number.isInteger(raw.count)||raw.count<2||raw.count>MAX_FRAMES||raw.index<0||raw.index>=raw.count||typeof raw.part!=="string"||!raw.part||wireBytes(raw)>FRAME_BYTES)return;
   if(route?raw.target!==route.target||raw.request!==route.request:raw.target!==undefined||raw.request!==undefined)return;
   const f=raw as unknown as Frame;
   for(const [key,a] of pending)if(a.expires<=now)pending.delete(key);
   const key=JSON.stringify([room,sender,f.transfer]);let a=pending.get(key);
   if(!a){
    // Reserve capacity for other senders; one connection cannot occupy all slots.
    let senderCount=0;for(const k of pending.keys()){const [,owner]=JSON.parse(k) as [string,string,string];if(owner===sender)senderCount++;}
    if(pending.size>=8||senderCount>=2)return;
    a={count:f.count,parts:new Map(),chars:0,expires:now+15000,target:f.target,request:f.request};pending.set(key,a);
   }
   if(a.count!==f.count||a.target!==f.target||a.request!==f.request){pending.delete(key);return;}
   const old=a.parts.get(f.index);if(old!==undefined){if(old!==f.part)pending.delete(key);return;}
   a.chars+=f.part.length;if(a.chars>MAX_LOGICAL_BYTES){pending.delete(key);return;}
   a.parts.set(f.index,f.part);if(a.parts.size!==a.count)return;
   pending.delete(key);const json=Array.from({length:a.count},(_,i)=>a!.parts.get(i)!).join("");
   if(encoder.encode(json).byteLength>MAX_LOGICAL_BYTES)return;
   const message:unknown=JSON.parse(json);
   if(!rec(message)||message.room!==room||message.host!==sender||(route?message.type!=="reply"||message.target!==route.target||message.request!==route.request:message.type!=="menu"))return;
   return message;
  }catch{return;}
 }};
}
