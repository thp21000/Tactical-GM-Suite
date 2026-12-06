import OBR from "@owlbear-rodeo/sdk";
import catalog from "./statTrackerSoundCatalog.json";
import {TRACKER_SOUND_PUBLIC_DIR,trackerSoundFilename} from "./statTrackerSoundAssets";
import {normalizeTrackerIconId} from "./statTrackerIcons";
import {shouldPlayTokenTrackerSound} from "./statTrackerSoundPolicy";
import type {TokenSoundPolicy} from "./statTokenSoundSettings";
import {TRACKER_SOUND_CHANNEL,createTrackerSoundReceiver,type TrackerSoundEvent} from "./statTrackerSoundBroadcast";
import type {StatTracker,StatTokenType} from "../statTypes";

const soundBase=import.meta.env.BASE_URL+TRACKER_SOUND_PUBLIC_DIR+"/";
const revision=import.meta.env.VITE_APP_COMMIT || "dev";
const entries:Record<string,string[]>=catalog;
const nextVariant=new Map<string,number>();
let active:HTMLAudioElement|undefined;
let warnedAutoplay=false;

function chooseVariant(iconId:string):{iconId:string;variant:number}|null {
  const id=normalizeTrackerIconId(iconId);
  const variants=entries[id];
  if(!variants?.length)return null;
  const variant=(nextVariant.get(id)??0)%variants.length;
  nextVariant.set(id,variant+1);
  return {iconId:id,variant};
}

function playVariant(iconId:string,variant:number):void {
  const source=entries[iconId]?.[variant];
  if(!source||typeof Audio==="undefined")return;
  const url=soundBase+trackerSoundFilename(iconId,source,variant)+"?v="+encodeURIComponent(revision);
  try{
    if(active){active.pause();active=undefined;}
    const audio=new Audio(url);
    active=audio;
    const release=()=>{if(active===audio)active=undefined;};
    audio.addEventListener("ended",release,{once:true});
    audio.addEventListener("error",release,{once:true});
    void audio.play().catch(error=>{
      release();
      if(error?.name==="NotAllowedError"&&!warnedAutoplay){
        warnedAutoplay=true;
        console.warn("[Tactical GM Suite / Stats audio] Autoplay blocked. Allow extension audio playback in Owlbear/browser settings.",error);
      }
    });
  }catch{ /* Audio unavailable; never interrupt tracker editing. */ }
}

// Form previews are deliberately local, not room events.
export function playTrackerIconSound(iconId:string):void {
  const chosen=chooseVariant(iconId);
  if(chosen)playVariant(chosen.iconId,chosen.variant);
}

export function playTrackerChangeSound(tokenType:StatTokenType,before:StatTracker,after:StatTracker,policy:Readonly<TokenSoundPolicy>|null,hiddenToken=false):void {
  // Gate BOTH immediate local playback and remote broadcast before choosing a variant.
  if(!shouldPlayTokenTrackerSound(tokenType,before,after,policy))return;
  const chosen=chooseVariant(after.iconId);
  if(!chosen)return;
  // Preserve immediate playback within the initiating user gesture.
  // REMOTE excludes this connection, so the background cannot echo it.
  playVariant(chosen.iconId,chosen.variant);
  if(!OBR.isAvailable||!OBR.isReady||before.visibility!=="public"||after.visibility!=="public"||hiddenToken)return;
  const id=typeof crypto!=="undefined"&&typeof crypto.randomUUID==="function"?
    crypto.randomUUID():Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
  const event:TrackerSoundEvent={version:1,id,...chosen};
  void OBR.broadcast.sendMessage(TRACKER_SOUND_CHANNEL,event,{destination:"REMOTE"})
    .catch(error=>console.warn("[Tactical GM Suite / Stats audio broadcast]",error));
}

// Called once per loaded background, for GM, players AND Cast (player view).
// The panel does not need to be open. Do not rebroadcast received messages.
export function setupTrackerSoundReceiver():()=>void {
  const receive=createTrackerSoundReceiver(entries,event=>playVariant(event.iconId,event.variant));
  const unsubscribe=OBR.broadcast.onMessage(TRACKER_SOUND_CHANNEL,event=>{
    receive(event.data,event.connectionId);
  });
  return ()=>{
    unsubscribe();
    if(active){active.pause();active=undefined;}
  };
}
