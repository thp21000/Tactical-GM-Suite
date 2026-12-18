import OBR from "@owlbear-rodeo/sdk";
import {ownsRenderItem} from "./environmentRenderOwnership";
import {LOCAL_FX_REDUCE} from "./environmentFxModel";
import {motionModeOf,effectiveReducedMotion,type MotionMode} from "./environmentSafetyModel";
export function readMotionMode():MotionMode{try{return motionModeOf(localStorage.getItem(LOCAL_FX_REDUCE));}catch{return "system";}}
export function reducedMotion(){
 return effectiveReducedMotion(readMotionMode(),window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}
export function watchMotion(change:()=>void){
 const media=window.matchMedia("(prefers-reduced-motion: reduce)");
 media.addEventListener("change",change);
 window.addEventListener("storage",e=>{if(e.key===null||e.key===LOCAL_FX_REDUCE)change();});
}
const prefix="fr.quentin.tactical-gm-suite/environment/";
export async function cleanupRender(kind:"localWeather"|"localSolar"|"localFx",current:()=>boolean){
 try{
  if(!current()||!await OBR.scene.isReady()||!current())return;
  const items=await OBR.scene.local.getItems(i=>ownsRenderItem(i,kind));
  if(current()&&items.length)await OBR.scene.local.deleteItems(items.map(i=>i.id));
 }catch(error){console.warn("[TGM render cleanup]",kind,error);}
}

export const LOCAL_RENDER_REFRESH=prefix+"renderRefresh";
export function requestRenderRefresh(room:string){
 try{localStorage.setItem(LOCAL_RENDER_REFRESH,JSON.stringify({room,nonce:crypto.randomUUID()}));return true;}catch{return false;}
}
export function watchRenderRefresh(change:()=>void){
 window.addEventListener("storage",e=>{
  if(e.key!==LOCAL_RENDER_REFRESH||!e.newValue)return;
  try{const x=JSON.parse(e.newValue);if(x.room===OBR.room.id&&typeof x.nonce==="string")change();}catch{/* ignore malformed local signal */}
 });
}
