import {createBossCueAudio} from "./bossCueAudio";
// One local cue per encounter, independent from the modal and HP changes.
// Session storage survives a normal refresh, without synchronizing any audio data.
const STORAGE_KEY="tgm.boss.intro.played";
const played=new Set<string>();
export function createBossIntroAudio(){
 const cue=createBossCueAudio(import.meta.env.BASE_URL+"boss-intro.mp3");
 const stop=cue.stop;
 const play=(room:string,encounter:string,createdAt:string)=>{
  const key=JSON.stringify([room,encounter,createdAt]);
  if(played.has(key))return;
  let previous:string[]=[];
  try{const value:unknown=JSON.parse(sessionStorage.getItem(STORAGE_KEY)??"[]");if(Array.isArray(value))previous=value.filter((x):x is string=>typeof x==="string").slice(-31);}catch{/* Session storage may be disabled. */}
  if(previous.includes(key))return;
  played.add(key);if(played.size>32)played.delete(played.values().next().value!);
  try{sessionStorage.setItem(STORAGE_KEY,JSON.stringify([...previous,key]));}catch{/* In-memory guard remains. */}
  cue.play();
 };
 return {play,stop};
}
