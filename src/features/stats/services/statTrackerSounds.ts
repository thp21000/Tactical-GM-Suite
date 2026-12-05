import catalog from "./statTrackerSoundCatalog.json";
import {TRACKER_SOUND_PUBLIC_DIR,trackerSoundFilename} from "./statTrackerSoundAssets";
import {normalizeTrackerIconId} from "./statTrackerIcons";
import {shouldPlayTrackerSound} from "./statTrackerSoundPolicy";
import type {StatTracker} from "../statTypes";

// The prebuild/predev generator copies the original files into public/
// using ASCII-only names. Cache-bust with the exact deployed revision.
const soundBase=import.meta.env.BASE_URL+TRACKER_SOUND_PUBLIC_DIR+"/";
const revision=import.meta.env.VITE_APP_COMMIT || "dev";
const entries:Record<string,string[]>=catalog;
const nextVariant=new Map<string,number>();
let active:HTMLAudioElement|undefined;

export function playTrackerIconSound(iconId:string):void {
  const id=normalizeTrackerIconId(iconId);
  const variants=entries[id]?.map((path,index)=>soundBase+trackerSoundFilename(id,path,index)+"?v="+encodeURIComponent(revision));
  if(!variants?.length||typeof Audio==="undefined")return;
  const index=(nextVariant.get(id)??0)%variants.length;
  nextVariant.set(id,index+1);
  // One short effect at a time per interface; rapid clicks restart rather
  // than stack dozens of audio tracks. Playback must start inside the gesture.
  try{
    if(active){active.pause();active=undefined;}
    const audio=new Audio(variants[index]);
    active=audio;
    const release=()=>{if(active===audio)active=undefined;};
    audio.addEventListener("ended",release,{once:true});
    audio.addEventListener("error",release,{once:true});
    void audio.play().catch(release);
  }catch{ /* Audio unavailable or blocked; never interrupt tracker editing. */ }
}

export function playTrackerChangeSound(before:StatTracker,after:StatTracker):void {
  if(shouldPlayTrackerSound(before,after))playTrackerIconSound(after.iconId);
}
