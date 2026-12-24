import {createRenderTelemetry,parseRenderTelemetrySample,type RenderTelemetrySample,type RenderTelemetry} from "./renderTelemetryModel";
import OBR from "@owlbear-rodeo/sdk";
const CHANNEL="tgm-environment-render-telemetry-v2";
export const renderTelemetry=createRenderTelemetry();
let initialized=false;
// This is local same-origin browser IPC, never an Owlbear broadcast or metadata write.
// Only aggregate counters are returned, never items, signatures or error messages.
export function setupRenderTelemetry(){
 if(initialized||!OBR.isAvailable||typeof BroadcastChannel==="undefined")return;
 initialized=true;
 OBR.onReady(()=>{
  try{
   const channel=new BroadcastChannel(CHANNEL),session=crypto.randomUUID();
   channel.onmessage=event=>{const x=event.data;
    if(!x||x.kind!=="request"||typeof x.nonce!=="string"||x.nonce.length>80||x.room!==OBR.room.id)return;
    const room=OBR.room.id;
    void OBR.player.getRole().then(role=>{
     if(role==="GM"&&room===OBR.room.id)channel.postMessage({kind:"response",nonce:x.nonce,room,sample:{session,ms:performance.now(),counters:renderTelemetry.snapshot()}});
    }).catch(()=>undefined);
   };
  }catch{/* diagnostic unavailable, never affect render */}
 });
}
export async function readRenderTelemetrySample(room:string):Promise<RenderTelemetrySample|null>{
 if(typeof BroadcastChannel==="undefined")return null;
 return new Promise(resolve=>{
  let channel:BroadcastChannel;
  try{channel=new BroadcastChannel(CHANNEL);}catch{resolve(null);return;}
  const nonce=crypto.randomUUID();
  const finish=(value:RenderTelemetrySample|null)=>{clearTimeout(timer);channel.close();resolve(value);};
  const timer=setTimeout(()=>finish(null),1800);
  channel.onmessage=event=>{
   const x=event.data;
   if(x?.kind==="response"&&x.nonce===nonce&&x.room===room){const parsed=parseRenderTelemetrySample(x.sample);if(parsed)finish(parsed);}
  };
  try{channel.postMessage({kind:"request",room,nonce});}catch{finish(null);}
 });
}

export async function readRenderTelemetry(room:string):Promise<RenderTelemetry|null>{return (await readRenderTelemetrySample(room))?.counters??null;}
