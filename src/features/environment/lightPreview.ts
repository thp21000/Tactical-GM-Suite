import {LIGHT_PREVIEW_TTL,parseLightPreview,type LightPreview} from "./lightPreviewModel";
import {parseLight,type LightSource} from "./lightModel";
const prefix="fr.quentin.tactical-gm-suite/environment/lightPreview/",eventName="tgm-local-light-preview";
const key=(room:string)=>prefix+room;
const signal=()=>window.dispatchEvent(new Event(eventName));
export function readLightPreview(room:string){try{return parseLightPreview(JSON.parse(localStorage.getItem(key(room))??"null"),room);}catch{return null;}}
export function clearRoomLightPreview(room:string){try{localStorage.removeItem(key(room));signal();}catch{/* optional local preview */}}
export function subscribeLightPreview(change:()=>void){
 const onStorage=(e:StorageEvent)=>{if(e.key===null||e.key.startsWith(prefix))change();};
 window.addEventListener("storage",onStorage);window.addEventListener(eventName,change);
 return ()=>{window.removeEventListener("storage",onStorage);window.removeEventListener(eventName,change);};
}
// Coalesce pointer events. Drafts are never written to shared metadata.
export function createLightPreviewWriter(room:string){
 const session=crypto.randomUUID();
 let latest:{base:LightSource;draft:LightSource}|null=null,timer:ReturnType<typeof setTimeout>|undefined,beat:ReturnType<typeof setInterval>|undefined;
 const flush=(heartbeat=false)=>{timer=undefined;if(!latest)return;try{if(heartbeat){const raw=JSON.parse(localStorage.getItem(key(room))??"null");if(raw?.session!==session){clear();return;}}const value:LightPreview={room,session,expires:Date.now()+LIGHT_PREVIEW_TTL,...latest};localStorage.setItem(key(room),JSON.stringify(value));signal();}catch{/* optional */}};
 const clear=()=>{latest=null;if(timer!==undefined)clearTimeout(timer);timer=undefined;if(beat!==undefined)clearInterval(beat);beat=undefined;try{const raw=JSON.parse(localStorage.getItem(key(room))??"null");if(raw?.session===session){localStorage.removeItem(key(room));signal();}}catch{/* optional */}};
 return {update(base:LightSource,draft:LightSource){const a=parseLight(base),b=parseLight(draft);if(!a||!b||a.id!==b.id){clear();return;}
  latest={base:a,draft:b};if(timer===undefined)timer=setTimeout(()=>flush(),16);if(beat===undefined)beat=setInterval(()=>{if(timer===undefined)flush(true);},1000);
 },clear};
}
