import {MODULE_IDS} from "../../../core/constants/ids";
import {readPreferences} from "../../../core/storage/preferences";
import OBR from "@owlbear-rodeo/sdk";
import catalog from "./statTrackerSoundCatalog.json";
import {TRACKER_SOUND_PUBLIC_DIR,trackerSoundFilename} from "./statTrackerSoundAssets";
import {normalizeTrackerIconId} from "./statTrackerIcons";
import {shouldPlayTokenTrackerSound} from "./statTrackerSoundPolicy";
import type {TokenSoundPolicy} from "./statTokenSoundSettings";
import {TRACKER_SOUND_CHANNEL,createTrackerSoundReceiver,type TrackerSoundEvent} from "./statTrackerSoundBroadcast";
import type {StatTracker,StatTokenType} from "../statTypes";

const soundBase=import.meta.env.BASE_URL+TRACKER_SOUND_PUBLIC_DIR+"/";
const revisions=__TGM_SOUND_REVISIONS__;
const entries:Record<string,string[]>=catalog;
const nextVariant=new Map<string,number>();
let active:HTMLAudioElement|undefined;
let releaseActive:(()=>void)|undefined;
const enabled=()=>readPreferences().moduleStates[MODULE_IDS.STATS]===true;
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
  if(!enabled())return;
  const filename=trackerSoundFilename(iconId,source,variant);
  const url=soundBase+filename+"?v="+encodeURIComponent(revisions[filename]??"dev");
  try{
    releaseActive?.();
    const audio=new Audio();
    audio.preload="none";
    active=audio;
    let released=false;
    const release=()=>{
      if(released)return;
      released=true;
      audio.removeEventListener("ended",release);
      audio.removeEventListener("error",release);
      audio.pause();audio.removeAttribute("src");audio.load();
      if(active===audio){active=undefined;releaseActive=undefined;}
    };
    releaseActive=release;
    audio.addEventListener("ended",release,{once:true});
    audio.addEventListener("error",release,{once:true});
    audio.src=url;
    void audio.play().catch(error=>{
      release();
      if(error?.name==="NotAllowedError"&&!warnedAutoplay){
        warnedAutoplay=true;
        console.warn("[Tactical GM Suite / Stats audio] Autoplay blocked. Allow extension audio playback in Owlbear/browser settings.",error);
      }
    });
  }catch{releaseActive?.(); /* Audio unavailable; never interrupt tracker editing. */ }
}

// Form previews are deliberately local, not room events.
export function playTrackerIconSound(iconId:string):void {
  const chosen=chooseVariant(iconId);
  if(chosen)playVariant(chosen.iconId,chosen.variant);
}

export function playTrackerChangeSound(tokenType:StatTokenType,before:StatTracker,after:StatTracker,policy:Readonly<TokenSoundPolicy>|null,hiddenToken=false):void {
  // Gate BOTH immediate local playback and remote broadcast before choosing a variant.
  if(!enabled()||!shouldPlayTokenTrackerSound(tokenType,before,after,policy))return;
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
// Keep the bounded replay guard across local module toggles.
const receive=createTrackerSoundReceiver(entries,event=>playVariant(event.iconId,event.variant));
export function setupTrackerSoundReceiver():()=>void {
  let subscribed=true;
  const unsubscribe=OBR.broadcast.onMessage(TRACKER_SOUND_CHANNEL,event=>{
    if(subscribed&&enabled())receive(event.data,event.connectionId);
  });
  return ()=>{
    subscribed=false;unsubscribe();releaseActive?.();
  };
}
