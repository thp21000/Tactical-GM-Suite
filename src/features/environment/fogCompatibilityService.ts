import {commitEnvironmentScene} from "./environmentSceneWrite";
import OBR,{isWall,type Item} from "@owlbear-rodeo/sdk";
import {jsonBytes,ROOM_LIMIT_BYTES} from "../../core/storage/roomBudget";
import {FOG_COMPAT_KEY,parseFogCompatibility,unknownFog,mergeById,type FogCompatibility,type FogIndicators} from "./fogCompatibilityModel";
import {sharedWallSegments} from "./lightModel";
export function nativeWalls(shared:Item[],local:Item[]){
 return mergeById(shared.filter(isWall),local.filter(isWall));
}
export function nativeWallSegments(shared:Item[],local:Item[]|null){
 return local===null?null:sharedWallSegments(nativeWalls(shared,local));
}
export function fogIndicators(shared:Item[],local:Item[]|null,filled:boolean|null):FogIndicators{
 if(local===null||filled===null)return unknownFog();
 const all=mergeById(shared,local);
 return {known:true,walls:nativeWalls(shared,local).filter(w=>w.visible).length,lights:all.filter(i=>i.type==="LIGHT").length,fog:filled||all.some(i=>i.layer==="FOG")};
}
// Only external fog signals/geometry; own effects never invalidate this signature.
export function localFogSignature(items:Item[]){
 return JSON.stringify(items.flatMap(i=>isWall(i)?[[i.id,i.visible,i.position,i.scale,i.rotation,i.doubleSided,i.points]]:i.type==="LIGHT"||i.layer==="FOG"?[[i.id,i.type,i.layer,i.visible,i.attachedTo??""]]:[]));
}
export async function readFogItems(){
 try{return await OBR.scene.local.getItems(i=>isWall(i)||i.type==="LIGHT"||i.layer==="FOG");}catch{return null;}
}
export async function readFogFilled(){
 try{return await OBR.scene.fog.getFilled();}catch{return null;}
}
export async function writeFogCompatibility(mode:FogCompatibility,current:()=>boolean){
 if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current())return false;
 const meta=await OBR.scene.getMetadata();if(!current())return false;
 if(parseFogCompatibility(meta[FOG_COMPAT_KEY])===mode)return true;
 if(jsonBytes({...meta,[FOG_COMPAT_KEY]:mode})>=ROOM_LIMIT_BYTES)return false;
 if(await OBR.player.getRole()!=="GM"||!current())return false;
 const fresh=await OBR.scene.getMetadata();
 if(!current()||fresh[FOG_COMPAT_KEY]!==meta[FOG_COMPAT_KEY])return false;
 return commitEnvironmentScene({[FOG_COMPAT_KEY]:meta[FOG_COMPAT_KEY]},{[FOG_COMPAT_KEY]:mode},current);
}
