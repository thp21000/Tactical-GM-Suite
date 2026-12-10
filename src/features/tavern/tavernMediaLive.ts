import OBR from "@owlbear-rodeo/sdk";
import {subscribeSceneReady} from "../../core/obr/sdkEvents";
import {assertRole} from "./tavernLiveStorage";
import {readLifeRegister} from "./tavernLifeStorage";
import {createTavernAmbientAudio} from "./tavernAmbientAudio";
import {defaultAppearance,makeMediaCommand,parseMediaCommand,encodeArrival,selectAmbience,normalizeAudioSettings,TAVERN_MEDIA_CHANNEL,TAVERN_PRESENTATION_ID,TAVERN_AUDIO_KEY,MEDIA_TTL,type AudioSettings,type MediaPayload,type MediaCommand} from "./tavernMediaModel";
import type {Tavern} from "./tavernModel";
export function readTavernAudioSettings(){try{return normalizeAudioSettings(JSON.parse(localStorage.getItem(TAVERN_AUDIO_KEY)??"null"));}catch{return normalizeAudioSettings(null);}}
export function saveTavernAudioSettings(value:AudioSettings){localStorage.setItem(TAVERN_AUDIO_KEY,JSON.stringify(normalizeAudioSettings(value)));}
export async function broadcastTavernMedia(room:string,payload:MediaPayload){
 await assertRole(room,"GM");const host=await OBR.player.getConnectionId();
 if(!await OBR.scene.isReady())throw Error("scene");
 await assertRole(room,"GM");
 const message=makeMediaCommand(room,host,crypto.randomUUID(),payload);
 await OBR.broadcast.sendMessage(TAVERN_MEDIA_CHANNEL,message,{destination:"ALL"});
}
export async function showTavernArrival(room:string,tavern:Tavern){await broadcastTavernMedia(room,{type:"arrival",name:tavern.name,subtitle:tavern.subtitle,standing:tavern.standing,appearance:tavern.appearance??defaultAppearance()});}
export async function playTavernAmbience(room:string,tavern:Tavern){
 await assertRole(room,"GM");
 const crowd=readLifeRegister(room).establishments.find(e=>e.tavernId===tavern.id)?.crowd??"quiet";
 await broadcastTavernMedia(room,{type:"ambient",url:selectAmbience(tavern.ambience,crowd)});
}
export const stopTavernAmbience=(room:string)=>broadcastTavernMedia(room,{type:"ambient",url:""});
// Modal operations are serialized across enable/disable cycles.
let modalQueue=Promise.resolve();
function enqueue(work:()=>Promise<void>){modalQueue=modalQueue.catch(()=>undefined).then(work).catch(error=>console.warn("[Tavern presentation]",error));}
export function clearTavernPresentation(){enqueue(async()=>{await OBR.modal.close(TAVERN_PRESENTATION_ID).catch(()=>undefined);});}
export function listenForTavernMedia(room:string,valid:()=>boolean){
 let alive=true,epoch=0,visualEpoch=0,visualHost="",soundHost="";
 let visualTimer:ReturnType<typeof setTimeout>|undefined,soundTimer:ReturnType<typeof setTimeout>|undefined;
 const audio=createTavernAmbientAudio(),current=()=>alive&&valid();
 audio.configure(readTavernAudioSettings());
 const seen=new Set<string>(),latest=new Map<string,number>(),rates=new Map<string,number>();
 const stopAudio=()=>{soundHost="";if(soundTimer!==undefined){clearTimeout(soundTimer);soundTimer=undefined;}audio.stop();};
 const closeVisual=()=>{visualEpoch++;visualHost="";if(visualTimer!==undefined){clearTimeout(visualTimer);visualTimer=undefined;}clearTavernPresentation();};
 const reset=()=>{epoch++;closeVisual();stopAudio();};
 const onStorage=(e:StorageEvent)=>{if(e.key===null||e.key===TAVERN_AUDIO_KEY)audio.configure(readTavernAudioSettings());};
 window.addEventListener("storage",onStorage);
 const offScene=subscribeSceneReady(reset);
 const offParty=OBR.party.onChange(players=>{
  if(!current())return;
  // The local host is not necessarily included in party.getPlayers/onChange.
  const snapshotEpoch=epoch,visual=visualHost,sound=soundHost;
  void Promise.all([OBR.player.getConnectionId(),OBR.player.getRole()]).then(([self,role])=>{
   if(!current()||snapshotEpoch!==epoch)return;
   const present=(host:string)=>host===self?role==="GM":players.some(p=>p.connectionId===host&&p.role==="GM");
   if(visual&&visualHost===visual&&!present(visual))closeVisual();
   if(sound&&soundHost===sound&&!present(sound))stopAudio();
  }).catch(()=>undefined);
 });
 let queue=Promise.resolve(),queued=0;
 const apply=(message:MediaCommand)=>{
  if(message.type==="ambient"){
   if(soundTimer!==undefined){clearTimeout(soundTimer);soundTimer=undefined;}
   if(!message.url){stopAudio();return;}
   soundHost=message.host;audio.play(message.url);
   soundTimer=setTimeout(stopAudio,Math.max(0,message.at+MEDIA_TTL-Date.now()));return;
  }
  closeVisual();const generation=visualEpoch;visualHost=message.host;
  enqueue(async()=>{
   if(!current()||visualEpoch!==generation)return;
   const remaining=message.at+message.appearance.duration*1000-Date.now();if(remaining<=0){visualHost="";return;}
   const url=new URL(import.meta.env.BASE_URL,window.location.origin);
   url.searchParams.set("view","tavern-presentation");url.searchParams.set("v","0.5.04");url.hash=encodeArrival(message).slice(1);
   await OBR.modal.open({id:TAVERN_PRESENTATION_ID,url:url.href,fullScreen:true,hideBackdrop:true,hidePaper:true,disablePointerEvents:true});
   if(!current()||generation!==visualEpoch){await OBR.modal.close(TAVERN_PRESENTATION_ID).catch(()=>undefined);return;}
   visualTimer=setTimeout(closeVisual,Math.max(0,message.at+message.appearance.duration*1000-Date.now())+100);
  });
 };
 const off=OBR.broadcast.onMessage(TAVERN_MEDIA_CHANNEL,event=>{
  if(!current())return;
  const message=parseMediaCommand(event.data,room),sender=event.connectionId;
  if(!message||message.host!==sender||queued>=32)return;
  const key=JSON.stringify([sender,message.type]),now=Date.now(),last=rates.get(key);
  if(last!==undefined&&now-last<250&&!(message.type==="ambient"&&!message.url))return;
  rates.set(key,now);if(rates.size>256)rates.delete(rates.keys().next().value!);
  const sceneEpoch=epoch;
  queued++;queue=queue.then(async()=>{
   if(!current()||epoch!==sceneEpoch||!parseMediaCommand(message,room))return;
   const [self,role,players,ready]=await Promise.all([OBR.player.getConnectionId(),OBR.player.getRole(),OBR.party.getPlayers(),OBR.scene.isReady()]);
   if(!current()||epoch!==sceneEpoch||!ready||!parseMediaCommand(message,room))return;
   if(sender===self?role!=="GM":!players.some(p=>p.connectionId===sender&&p.role==="GM"))return;
   const id=JSON.stringify([sender,message.id]);if(seen.has(id)||message.at<(latest.get(key)??0))return;
   seen.add(id);if(seen.size>128)seen.delete(seen.values().next().value!);
   latest.set(key,message.at);if(latest.size>256)latest.delete(latest.keys().next().value!);
   apply(message);
  }).catch(error=>{if(current())console.warn("[Tavern media]",error);}).finally(()=>{queued--;});
 });
 return()=>{alive=false;off();offScene();offParty();window.removeEventListener("storage",onStorage);reset();};
}
