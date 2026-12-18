import OBR from "@owlbear-rodeo/sdk";
import {VISION_STOP_KEY,visionLocalOwned,visionLocalCounts,localVisionRequestMatches} from "./visionSafetyModel";
import {VISION_PREVIEW_KEY} from "./visionPreviewModel";
import {NATIVE_PILOT_REQUEST} from "./nativeVisionPilotModel";
export function clearRoomVisionRequest(key:string,room:string,nonce?:string){
 try{if(localVisionRequestMatches(localStorage.getItem(key),room,nonce))localStorage.removeItem(key);}catch{/* unavailable */}
}
export function watchVisionStop(stop:()=>void){
 window.addEventListener("storage",e=>{if(e.key===VISION_STOP_KEY&&localVisionRequestMatches(e.newValue,OBR.room.id))stop();});
}
export async function inspectLocalVision(current:()=>boolean){
 if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current())return null;
 const items=await OBR.scene.local.getItems(visionLocalOwned);
 if(!current()||await OBR.player.getRole()!=="GM"||!current())return null;
 return visionLocalCounts(items);
}
// Signal the background reconcilers to invalidate queued work. Do not edit
// shared items, fog settings, or provider metadata here.
export async function requestVisionStop(current:()=>boolean){
 const room=OBR.room.id;
 if(!current()||await OBR.player.getRole()!=="GM"||!current()||room!==OBR.room.id)return false;
 clearRoomVisionRequest(VISION_PREVIEW_KEY,room);
 clearRoomVisionRequest(NATIVE_PILOT_REQUEST,room);
 localStorage.setItem(VISION_STOP_KEY,JSON.stringify({room,nonce:crypto.randomUUID()}));
 return true;
}
