import {useEffect,useState} from "react";
import {GAME_EVENT,gameLiveKey,readGameHost,readGameSnapshot} from "./tavernGameLive";
export function useContestLive(roomId:string,audience:"gm"|"player"="gm"){
 const read=()=>({host:audience==="gm"?readGameHost(roomId):null,snapshot:audience==="player"?readGameSnapshot(roomId):null});
 const [state,setState]=useState(read);
 useEffect(()=>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  const refresh=()=>{if(timer!==undefined)clearTimeout(timer);const next=read();setState(next);const expires=[next.host?.expiresAt,next.snapshot?.expiresAt].filter((v):v is number=>typeof v==="number");if(expires.length)timer=setTimeout(refresh,Math.max(1,Math.min(...expires)-Date.now()+10));};
  const storage=(e:StorageEvent)=>{if(e.key===null||e.key.startsWith(gameLiveKey(roomId)))refresh();};
  refresh();window.addEventListener("storage",storage);window.addEventListener(GAME_EVENT,refresh);
  return()=>{if(timer!==undefined)clearTimeout(timer);window.removeEventListener("storage",storage);window.removeEventListener(GAME_EVENT,refresh);};
 },[roomId,audience]);return state;
}
