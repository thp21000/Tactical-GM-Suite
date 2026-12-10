import {defaultAudioSettings,type AudioSettings} from "./tavernMediaModel.ts";
type Track={audio:HTMLAudioElement;url:string;gain:number;dispose:()=>void};
export function createTavernAmbientAudio(makeAudio:()=>HTMLAudioElement=()=>new Audio(),report:()=>void=()=>console.warn("[Tavern ambience] Playback unavailable")){
 let active:Track|undefined,retiring:Track|undefined,timer:ReturnType<typeof setInterval>|undefined;
 let settings=defaultAudioSettings();
 const volume=(track:Track)=>{track.audio.volume=Math.max(0,Math.min(1,settings.volume*track.gain));track.audio.muted=settings.muted;};
 const clear=()=>{if(timer!==undefined){clearInterval(timer);timer=undefined;}};
 const drop=(track:Track|undefined)=>{if(!track)return;if(active===track)active=undefined;if(retiring===track)retiring=undefined;track.dispose();};
 const configure=(next:AudioSettings)=>{settings=next;if(active)volume(active);if(retiring)volume(retiring);};
 const fade=(duration:number)=>{
  clear();const incoming=active,outgoing=retiring,from=incoming?.gain??0,old=outgoing?.gain??0,start=Date.now();
  if(duration<=0){if(incoming){incoming.gain=1;volume(incoming);}drop(outgoing);return;}
  timer=setInterval(()=>{const progress=Math.min(1,(Date.now()-start)/duration);if(incoming&&active===incoming){incoming.gain=from+(1-from)*progress;volume(incoming);}if(outgoing&&retiring===outgoing){outgoing.gain=old*(1-progress);volume(outgoing);}if(progress>=1){clear();drop(outgoing);}},40);
 };
 const stop=(duration=0)=>{clear();drop(retiring);if(!active)return;if(duration<=0){drop(active);return;}retiring=active;active=undefined;fade(duration);};
 const alignTrack=(audio:HTMLAudioElement,startedAt:number)=>{if(!Number.isFinite(audio.duration)||audio.duration<=0)return;try{audio.currentTime=Math.max(0,Date.now()-startedAt)/1000%audio.duration;}catch{/* non-seekable stream */}};
 const play=(url:string,duration=0,startedAt?:number,resync=false)=>{
  if(!url){stop(duration);return;}if(active?.url===url){if(resync&&startedAt!==undefined)alignTrack(active.audio,startedAt);return;}
  clear();drop(retiring);if(duration<=0)drop(active);else{retiring=active;active=undefined;}
  let track:Track|undefined;
  try{
   const audio=makeAudio();let disposed=false;
   const failed=()=>{if(active!==track){if(retiring===track)drop(track);return;}clear();drop(track);if(retiring){active=retiring;retiring=undefined;active.gain=1;volume(active);}report();};
   const align=()=>{if(!disposed&&startedAt!==undefined)alignTrack(audio,startedAt);};
   track={audio,url,gain:duration>0?0:1,dispose:()=>{if(disposed)return;disposed=true;audio.removeEventListener("error",failed);audio.removeEventListener("loadedmetadata",align);audio.pause();audio.removeAttribute("src");audio.load();}};
   active=track;audio.addEventListener("error",failed,{once:true});if(startedAt!==undefined)audio.addEventListener("loadedmetadata",align,{once:true});audio.loop=true;audio.preload="none";volume(track);audio.src=url;
   void audio.play().then(()=>{if(active===track&&duration>0)fade(duration);},failed).catch(failed);
  }catch{drop(track);if(retiring){active=retiring;retiring=undefined;active.gain=1;volume(active);}report();}
 };
 return {play,stop,configure};
}
