import {parseDetectionArt} from "./detectionArtModel.ts";
import type {DetectionBrief} from "./creatureDetectionModel.ts";

// Experimental, transport-neutral primitives. Do not send plaintext or trust
// IDs claimed by a broadcast. SDK sender and assignment checks are mandatory
// at the future integration boundary; encryption alone does not authenticate a GM.
export const DETECTION_TRANSPORT_CHANNEL="fr.quentin.tactical-gm-suite/environment/detection-v1";
export const DETECTION_TTL_MS=60_000;
const MAX_PAYLOAD_BYTES=6000;
export type DetectionContext={room:string;gmConnection:string;playerConnection:string;observer:string;system:"PF2E"|"DND5E"|"GENERIC";request:string;issued:number};
export type DetectionEnvelope={v:1;context:DetectionContext;publicKey:string;iv:string;ciphertext:string};
export type DetectionKeyPair={publicKey:string;privateKey:CryptoKey};
type PartyConnection={id:string;connectionId:string;role:string};
const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const exact=(x:Record<string,unknown>,keys:string[])=>Object.keys(x).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(x,k));
const id=(x:unknown):x is string=>typeof x==="string"&&x.length>0&&x.length<=128&&!/[\u0000-\u001f\u007f]/.test(x);
const hex=(x:unknown,min:number,max=min):x is string=>typeof x==="string"&&x.length>=min&&x.length<=max&&x.length%2===0&&/^[0-9a-f]+$/.test(x);
const encode=(buf:ArrayBuffer)=>Array.from(new Uint8Array(buf),n=>n.toString(16).padStart(2,"0")).join("");
function decode(s:string):ArrayBuffer {
 const b=new ArrayBuffer(s.length/2),a=new Uint8Array(b);
 for(let i=0;i<a.length;i++)a[i]=parseInt(s.slice(i*2,i*2+2),16);
 return b;
}
const utf8=(s:string):ArrayBuffer=>new TextEncoder().encode(s).slice().buffer as ArrayBuffer;
export function parseDetectionContext(x:unknown,now=Date.now()):DetectionContext|null{
 if(!object(x)||!exact(x,["room","gmConnection","playerConnection","observer","system","request","issued"])||!id(x.room)||!id(x.gmConnection)||!id(x.playerConnection)||x.gmConnection===x.playerConnection||!id(x.observer)||(x.system!=="PF2E"&&x.system!=="DND5E"&&x.system!=="GENERIC")||!hex(x.request,32)||typeof x.issued!=="number"||!Number.isSafeInteger(x.issued)||!Number.isFinite(now)||x.issued>now+5000||now-x.issued>DETECTION_TTL_MS)return null;
 return {room:x.room,gmConnection:x.gmConnection,playerConnection:x.playerConnection,observer:x.observer,system:x.system,request:x.request,issued:x.issued};
}
const canonical=(c:DetectionContext)=>JSON.stringify([1,DETECTION_TRANSPORT_CHANNEL,c.room,c.gmConnection,c.playerConnection,c.observer,c.system,c.request,c.issued]);
export function parseDetectionEnvelope(x:unknown,now=Date.now()):DetectionEnvelope|null{
 if(!object(x)||!exact(x,["v","context","publicKey","iv","ciphertext"])||x.v!==1||!hex(x.publicKey,130)||!x.publicKey.startsWith("04")||!hex(x.iv,24)||!hex(x.ciphertext,34,(MAX_PAYLOAD_BYTES+16)*2))return null;
 const context=parseDetectionContext(x.context,now);
 return context?{v:1,context,publicKey:x.publicKey,iv:x.iv,ciphertext:x.ciphertext}:null;
}
export function parseTransportBrief(x:unknown):DetectionBrief|null{
 if(!object(x)||!exact(x,["markers","presence"])||typeof x.presence!=="boolean"||!Array.isArray(x.markers)||x.markers.length>128)return null;
 const markers:DetectionBrief["markers"]=[];
 for(const m of x.markers){
  if(!object(m)||typeof m.dx!=="number"||typeof m.dy!=="number"||![m.dx,m.dy].every(n=>Number.isFinite(n)&&Math.abs(n)<=10000))return null;
  if(m.kind==="observed"&&(exact(m,["kind","name","dx","dy"])||exact(m,["kind","name","dx","dy","art"]))&&typeof m.name==="string"&&m.name.length<=100&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(m.name)){const art=m.art===undefined?undefined:parseDetectionArt(m.art);if(m.art!==undefined&&!art)return null;markers.push({kind:m.kind,name:m.name,dx:m.dx,dy:m.dy,...(art?{art}:{})});}
  else if(m.kind==="hidden"&&exact(m,["kind","dx","dy"]))markers.push({kind:m.kind,dx:m.dx,dy:m.dy});
  else return null;
 }
 return {markers,presence:x.presence};
}
// Pure authorization gates for the future SDK adapter. Party identity must
// come from the SDK, never the incoming JSON. A role or assignment change
// invalidates the corresponding request. Connection IDs disambiguate tabs.
export function authorizeDetectionRequest(c:DetectionContext,actualSender:string,room:string,gmConnection:string,party:readonly PartyConnection[],assignedPlayer:string|undefined,observerEligible:boolean){
 return observerEligible&&!!assignedPlayer&&c.room===room&&c.gmConnection===gmConnection&&c.playerConnection===actualSender&&party.filter(p=>p.connectionId===actualSender).length===1&&party.some(p=>p.connectionId===actualSender&&p.id===assignedPlayer&&p.role==="PLAYER");
}
export function authorizeDetectionResponse(c:DetectionContext,actualSender:string,room:string,playerConnection:string,party:readonly PartyConnection[],observerStillAssigned:boolean){
 return observerStillAssigned&&c.room===room&&c.playerConnection===playerConnection&&c.gmConnection===actualSender&&party.filter(p=>p.connectionId===actualSender).length===1&&party.some(p=>p.connectionId===actualSender&&p.role==="GM");
}
export function newDetectionRequestId(){return encode(crypto.getRandomValues(new Uint8Array(16)).buffer);}
export async function createDetectionKeyPair():Promise<DetectionKeyPair>{
 const pair=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},false,["deriveBits"]);
 return {publicKey:encode(await crypto.subtle.exportKey("raw",pair.publicKey)),privateKey:pair.privateKey};
}
async function deriveKey(privateKey:CryptoKey,publicHex:string,c:DetectionContext){
 if(!hex(publicHex,130)||!publicHex.startsWith("04"))throw Error("invalidPublicKey");
 const peer=await crypto.subtle.importKey("raw",decode(publicHex),{name:"ECDH",namedCurve:"P-256"},false,[]);
 const secret=await crypto.subtle.deriveBits({name:"ECDH",public:peer},privateKey,256);
 const input=await crypto.subtle.importKey("raw",secret,"HKDF",false,["deriveKey"]);
 return crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:decode(c.request),info:utf8(canonical(c))},input,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
export async function sealDetectionBrief(raw:DetectionBrief,recipientPublicKey:string,context:DetectionContext,now=Date.now()):Promise<DetectionEnvelope>{
 const c=parseDetectionContext(context,now),brief=parseTransportBrief(raw);
 if(!c||!brief)throw Error("invalidBrief");
 const payload=utf8(JSON.stringify(brief));
 if(payload.byteLength>MAX_PAYLOAD_BYTES)throw Error("briefTooLarge");
 const pair=await createDetectionKeyPair(),key=await deriveKey(pair.privateKey,recipientPublicKey,c);
 const iv=crypto.getRandomValues(new Uint8Array(12)).buffer;
 const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:utf8(canonical(c)),tagLength:128},key,payload);
 return {v:1,context:c,publicKey:pair.publicKey,iv:encode(iv),ciphertext:encode(ciphertext)};
}
// Caller must keep pending requests in memory, consume them once, and
// recheck authorization after await. No automatic replay tracking or SDK I/O here.
export async function openDetectionBrief(raw:unknown,expected:DetectionContext,recipientPrivateKey:CryptoKey,now=Date.now()):Promise<DetectionBrief|null>{
 try{
  const envelope=parseDetectionEnvelope(raw,now),c=parseDetectionContext(expected,now);
  if(!envelope||!c||canonical(envelope.context)!==canonical(c))return null;
  const key=await deriveKey(recipientPrivateKey,envelope.publicKey,c);
  const bytes=await crypto.subtle.decrypt({name:"AES-GCM",iv:decode(envelope.iv),additionalData:utf8(canonical(c)),tagLength:128},key,decode(envelope.ciphertext));
  if(bytes.byteLength>MAX_PAYLOAD_BYTES)return null;
  return parseTransportBrief(JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes)));
 }catch{return null;}
}

export type DetectionRequest={v:1;kind:"request";context:DetectionContext;publicKey:string};
export function parseDetectionRequest(raw:unknown,now=Date.now()):DetectionRequest|null{
 if(!object(raw)||!exact(raw,["v","kind","context","publicKey"])||raw.v!==1||raw.kind!=="request"||!hex(raw.publicKey,130)||!raw.publicKey.startsWith("04"))return null;
 const context=parseDetectionContext(raw.context,now);
 return context?{v:1,kind:"request",context,publicKey:raw.publicKey}:null;
}
// Bounded replay window. Never evict a still-valid nonce to make room.
export class DetectionReplayWindow{
 private entries=new Map<string,number>();
 accept(c:DetectionContext,now=Date.now()){
  for(const [key,expiry] of this.entries)if(expiry<now)this.entries.delete(key);
  if(!parseDetectionContext(c,now)||this.entries.has(c.request)||this.entries.size>=64)return false;
  this.entries.set(c.request,c.issued+DETECTION_TTL_MS);return true;
 }
}
