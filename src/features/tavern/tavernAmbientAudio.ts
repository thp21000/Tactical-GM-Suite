import {defaultAudioSettings,type AudioSettings} from "./tavernMediaModel.ts";
// Own exactly one audio element; never restart an unchanged track.
export function createTavernAmbientAudio(makeAudio:()=>HTMLAudioElement=()=>new Audio(),report:()=>void=()=>console.warn("[Tavern ambience] Playback unavailable")){
 let active:HTMLAudioElement|undefined,source="",release:(()=>void)|undefined;
 let settings=defaultAudioSettings();
 const stop=()=>{release?.();};
 const configure=(next:AudioSettings)=>{settings=next;if(active){active.volume=next.volume;active.muted=next.muted;}};
 const play=(url:string)=>{
  if(!url){stop();return;}
  if(active&&source===url)return;
  stop();
  try{
   const audio=makeAudio();active=audio;source=url;
   const cleanup=()=>{if(active!==audio)return;active=undefined;source="";release=undefined;audio.removeEventListener("error",failed);audio.pause();audio.removeAttribute("src");audio.load();};
   const failed=()=>{if(active!==audio)return;cleanup();report();};
   release=cleanup;audio.addEventListener("error",failed,{once:true});audio.loop=true;audio.preload="none";audio.volume=settings.volume;audio.muted=settings.muted;
   audio.src=url;void audio.play().catch(failed);
  }catch{stop();report();}
 };
 return {play,stop,configure};
}
