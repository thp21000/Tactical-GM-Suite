import {commitEnvironmentScene} from "./environmentSceneWrite";
import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {isTokenAssignedToPlayerId} from "../../core/tokens/tokenPlayerAssignment";
import {readEmbeddedStatToken} from "../stats/services/statTokenSceneLinks";
import {canViewerSeeCondition} from "../stats/services/statPermissions";
import {readGameSystem} from "../../core/preferences/roomGameSystem";
import {jsonBytes,ROOM_LIMIT_BYTES} from "../../core/storage/roomBudget";
import type {VisionSystem} from "./environmentModel";
import {VISION_AMBIENT_KEY,visionProfileKey,parseVision,parseAmbient,readVision,type VisionProfile,type RulesAmbient} from "./visionProfileModel";
import {SOLAR_SCENE_KEY,parseSolar} from "./solarModel";
import {ZONE_SCENE_KEY,parseZones} from "./zoneModel";
import {LIGHT_SCENE_KEY,parseLights} from "./lightModel";
import {readFogItems,nativeWallSegments} from "./fogCompatibilityService";
import {effectiveEnvironment} from "./contextAmbienceModel";
import {resolveSceneLights} from "./lightSceneService";
import {nativeLightSignal} from "./visionConditionModel";
export async function writeVisionProfile(id:string,system:VisionSystem,expected:VisionProfile,next:VisionProfile|null,current:()=>boolean){
 if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current()||await readGameSystem()!==system||!current())return false;
 const value=next===null?null:parseVision(next,system);if(next&&!value)return false;
 let updated=false;
 await OBR.scene.items.updateItems([id],items=>{
  const item=items[0];if(!current()||!item||!isSupportedTacticalTokenItem(item)||JSON.stringify(readVision(item.metadata,system))!==JSON.stringify(expected))return;
  const key=visionProfileKey(system),metadata={...item.metadata};
  if(value)metadata[key]=value;else delete metadata[key];
  if(jsonBytes(metadata)>=ROOM_LIMIT_BYTES)return;
  if(value)item.metadata[key]=value;else delete item.metadata[key];
  updated=true;
 });
 return updated&&current();
}
export async function writeRulesAmbient(mode:RulesAmbient,current:()=>boolean){
 if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current())return false;
 const meta=await OBR.scene.getMetadata();if(!current())return false;
 if(parseAmbient(meta[VISION_AMBIENT_KEY])===mode)return true;
 if(jsonBytes({...meta,[VISION_AMBIENT_KEY]:mode})>=ROOM_LIMIT_BYTES)throw Error("sceneQuota");
 if(await OBR.player.getRole()!=="GM"||!current())return false;
 const fresh=await OBR.scene.getMetadata();
 if(!current()||fresh[VISION_AMBIENT_KEY]!==meta[VISION_AMBIENT_KEY])return false;
 return commitEnvironmentScene({[VISION_AMBIENT_KEY]:meta[VISION_AMBIENT_KEY]},{[VISION_AMBIENT_KEY]:mode},current);
}
export function ownVisionTokens(items:Item[],id:string){return items.filter(item=>item.visible===true&&isSupportedTacticalTokenItem(item)&&isTokenAssignedToPlayerId(item,id));}
export async function readVisionSnapshot(system:VisionSystem,current:()=>boolean){
 if(!current()||!await OBR.scene.isReady()||!current())return null;
 const [role,self]=await Promise.all([OBR.player.getRole(),OBR.player.getId()]);
 if(!current())return null;
 const items=await OBR.scene.items.getItems();if(!current())return null;
 const gm=role==="GM";
 const allowed=gm?items.filter(isSupportedTacticalTokenItem):role==="PLAYER"?ownVisionTokens(items,self):[];
 const tokens=allowed.flatMap(item=>{
  const stat=readEmbeddedStatToken(item);
  if(!gm&&stat?.isHiddenFromPlayers)return [];
  const conditions=(stat?.conditions??[]).filter(c=>gm||!!stat&&canViewerSeeCondition(stat,c,{role:"player",playerId:self})).map(c=>({id:c.id,conditionId:c.conditionId}));
  const profile=readVision(item.metadata,system);
  // Player UI shows base profile and only authorized conditions. Do not expose a private link or infer its expiry.
  if(!gm)delete profile.temporary;
  return [{id:item.id,name:item.name,position:item.position,rotation:item.rotation,visible:item.visible,profile,configured:parseVision(item.metadata[visionProfileKey(system)],system)!==null,conditions}];
 });
 if(!gm){
  const ids=new Set(tokens.map(t=>t.id));
  let local:Item[]|null=null;
  if(ids.size)try{local=await OBR.scene.local.getItems(i=>i.type==="LIGHT"&&typeof i.attachedTo==="string"&&ids.has(i.attachedTo));}catch{/* unknown */}
  if(!current()||await OBR.player.getRole()!==role||!current()||await OBR.player.getId()!==self||!current())return null;
  return {gm,tokens:tokens.map(t=>({...t,nativeSignal:nativeLightSignal(t.id,local)})),scene:null};
 }
 const [meta,dpi,scale,local]=await Promise.all([OBR.scene.getMetadata(),OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),readFogItems()]);
 if(!current()||await OBR.player.getRole()!=="GM"||!current())return null;
 const environment=effectiveEnvironment(meta);
 const scene={solar:environment.solar,zones:parseZones(meta[ZONE_SCENE_KEY]),ambient:environment.ambient,baseAmbient:parseAmbient(meta[VISION_AMBIENT_KEY]),contextExpiresAt:environment.context?.expiresAt,lights:resolveSceneLights(parseLights(meta[LIGHT_SCENE_KEY]),items,dpi,scale.raw,local,parseZones(meta[ZONE_SCENE_KEY])),walls:nativeWallSegments(items,local),grid:{dpi,rawScale:scale.raw}};
 return {gm,tokens:tokens.map(t=>({...t,nativeSignal:nativeLightSignal(t.id,local)})),scene};
}
export type VisionSnapshot=NonNullable<Awaited<ReturnType<typeof readVisionSnapshot>>>;
