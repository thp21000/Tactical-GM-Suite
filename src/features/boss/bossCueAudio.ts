// A single local one-shot audio channel with deterministic cleanup.
// Used by both boss intro and victory. Media failures never block gameplay.
export function createBossCueAudio(source:string,makeAudio:()=>HTMLAudioElement=()=>new Audio(),report:(error:unknown)=>void=error=>console.warn("[Boss audio]",error)){
 let active:HTMLAudioElement|undefined;
 let release:(()=>void)|undefined;
 const stop=()=>{release?.();};
 const play=()=>{
  stop();
  try{
   const audio=makeAudio();active=audio;
   const cleanup=()=>{
    if(active!==audio)return;
    active=undefined;release=undefined;
    audio.removeEventListener("ended",cleanup);audio.removeEventListener("error",failed);
    audio.pause();audio.removeAttribute("src");audio.load();
   };
   const failed=()=>{if(active!==audio)return;cleanup();report(new Error("Unable to load boss audio: "+source));};
   release=cleanup;
   audio.addEventListener("ended",cleanup,{once:true});audio.addEventListener("error",failed,{once:true});
   audio.preload="none";audio.src=source;
   void audio.play().catch(error=>{if(active!==audio)return;cleanup();report(error);});
  }catch(error){stop();report(error);}
 };
 return {play,stop};
}
