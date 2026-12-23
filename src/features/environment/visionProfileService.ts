import {ARCHITECTURE_KEY,parseArchitecture} from "./architectureModel";
import {commitEnvironmentScene} from "./environmentSceneWrite";
import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {isTokenAssignedToPlayerId,readTokenPlayerAssignment} from "../../core/tokens/tokenPlayerAssignment";
import {readEmbeddedStatToken} from "../stats/services/statTokenSceneLinks";
import {canViewerSeeCondition} from "../stats/services/statPermissions";
import {readGameSystem} from "../../core/preferences/roomGameSystem";
import {jsonBytes,ROOM_LIMIT_BYTES} from "../../core/storage/roomBudget";
import type {VisionSystem} from "./environmentModel";
import {VISION_AMBIENT_KEY,visionProfileKey,parseVision,parseAmbient,readVision,newRegisteredVision,type VisionProfile,type RulesAmbient} from "./visionProfileModel";
import {SOLAR_SCENE_KEY,parseSolar} from "./solarModel";
import {ZONE_SCENE_KEY,parseZones} from "./zoneModel";
import {isLightDaytime,scheduledLights} from "./lightDayPolicy";
import {LIGHT_SCENE_KEY,parseLights} from "./lightModel";
import {readFogItems,readFogFilled,fogIndicators,nativeWallSegments} from "./fogCompatibilityService";
import {effectiveEnvironment} from "./contextAmbienceModel";
import {resolveSceneLights} from "./lightSceneService";
import {FOG_COMPAT_KEY,parseFogCompatibility,visionCompatibilityStatus} from "./fogCompatibilityModel";
import {nativeLightSignal} from "./visionConditionModel";
import {playerVisionCard} from "./playerVisionModel";
export async function writeVisionProfile(id:string,system:VisionSystem,expected:VisionProfile,next:VisionProfile|null,current:()=>boolean,expectedConfigured?:boolean){
 if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current()||await readGameSystem()!==system||!current())return false;
 const value=next===null?null:parseVision(next,system);if(next&&!value)return false;
 let updated=false;
 await OBR.scene.items.updateItems([id],items=>{
  const item=items[0];if(!current()||!item||!isSupportedTacticalTokenItem(item)||JSON.stringify(readVision(item.metadata,system))!==JSON.stringify(expected)||expectedConfigured!==undefined&&(parseVision(item.metadata[visionProfileKey(system)],system)!==null)!==expectedConfigured)return;
  const key=visionProfileKey(system),metadata={...item.metadata};
  if(value)metadata[key]=value;else delete metadata[key];
  if(jsonBytes(metadata)>=ROOM_LIMIT_BYTES)return;
  if(value)item.metadata[key]=value;else delete item.metadata[key];
  updated=true;
 });
 return updated&&current();
}
export async function registerVisionTokens(ids:readonly string[],system:VisionSystem,current:()=>boolean){
 if(!current()||!await OBR.scene.isReady()||await OBR.player.getRole()!=="GM"||await readGameSystem()!==system||!current())return 0;
 const selected=[...new Set(ids)].slice(0,100);if(!selected.length)return 0;
 let count=0;
 await OBR.scene.items.updateItems(selected,items=>{
  if(!current())return;
  for(const item of items){
   if(!isSupportedTacticalTokenItem(item))continue;
   const key=visionProfileKey(system);
   if(item.metadata[key]!==undefined)continue;
   const value=newRegisteredVision();if(jsonBytes({...item.metadata,[key]:value})>=ROOM_LIMIT_BYTES)continue;
   item.metadata[key]=value;count++;
  }
 });
 return current()?count:0;
}
export async function writeRulesAmbient(mode:RulesAmbient,current:()=>boolean){
 if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current())return false;
 const meta=await OBR.scene.getMetadata();if(!current())return false;
 if(parseAmbient(meta[VISION_AMBIENT_KEY])===mode)return true;
 if(await OBR.player.getRole()!=="GM"||!current())return false;
 const fresh=await OBR.scene.getMetadata();
 if(!current()||fresh[VISION_AMBIENT_KEY]!==meta[VISION_AMBIENT_KEY])return false;
 return commitEnvironmentScene({[VISION_AMBIENT_KEY]:meta[VISION_AMBIENT_KEY]},{[VISION_AMBIENT_KEY]:mode},current);
}
export function ownVisionTokens(items:Item[],id:string){return items.filter(item=>item.visible===true&&isSupportedTacticalTokenItem(item)&&isTokenAssignedToPlayerId(item,id));}
export function playerVisionCards(items:Item[],self:string,system:VisionSystem){
 return ownVisionTokens(items,self).flatMap(item=>{
  const stat=readEmbeddedStatToken(item);
  if(stat?.isHiddenFromPlayers)return [];
  const authorized=(stat?.conditions??[]).filter(c=>!!stat&&canViewerSeeCondition(stat,c,{role:"player",playerId:self})).map(c=>({id:c.id,conditionId:c.conditionId}));
  const profile=parseVision(item.metadata[visionProfileKey(system)],system);return profile?[playerVisionCard(item.id,item.name,profile,authorized,system)]:[];
 }).sort((a,b)=>a.id.localeCompare(b.id));
}
export async function readVisionSnapshot(system:VisionSystem,current:()=>boolean){
 if(!current()||!await OBR.scene.isReady()||!current())return null;
 const [role,self]=await Promise.all([OBR.player.getRole(),OBR.player.getId()]);
 if(!current())return null;
 const items=await OBR.scene.items.getItems();if(!current())return null;
 if(role!=="GM"){
  if(role!=="PLAYER")return null;
  const cards=playerVisionCards(items,self,system),ids=new Set(cards.map(t=>t.id));
  let local:Item[]|null=null;
  if(ids.size)try{local=await OBR.scene.local.getItems(i=>i.type==="LIGHT"&&typeof i.attachedTo==="string"&&ids.has(i.attachedTo));}catch{/* unknown */}
  if(!current()||await OBR.player.getRole()!=="PLAYER"||!current()||await OBR.player.getId()!==self||!current())return null;
  // Recheck the authorized projection after the async local query. No stale
  // assignments, newly hidden tokens or newly restricted conditions are returned.
  const fresh=playerVisionCards(await OBR.scene.items.getItems(),self,system);
  if(!current()||await OBR.player.getRole()!=="PLAYER"||!current()||await OBR.player.getId()!==self||!current())return null;
  if(JSON.stringify(fresh)!==JSON.stringify(cards))return null;
  return {gm:false as const,playerId:self,tokens:cards.map(t=>({...t,nativeSignal:nativeLightSignal(t.id,local)})),scene:null};
 }
 const tokens=items.filter(isSupportedTacticalTokenItem).map(item=>{
  const stat=readEmbeddedStatToken(item);
  const conditions=(stat?.conditions??[]).map(c=>({id:c.id,conditionId:c.conditionId}));
  const assignment=readTokenPlayerAssignment(item);
  return {assignment:assignment?{playerId:assignment.playerId,playerName:assignment.playerName}:undefined,id:item.id,name:item.name,position:item.position,rotation:item.rotation,visible:item.visible,hidden:stat?.isHiddenFromPlayers===true,profile:readVision(item.metadata,system),configured:parseVision(item.metadata[visionProfileKey(system)],system)!==null,conditions};
 });
 const [meta,dpi,scale,local,filled]=await Promise.all([OBR.scene.getMetadata(),OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),readFogItems(),readFogFilled()]);
 if(!current()||await OBR.player.getRole()!=="GM"||!current())return null;
 const environment=effectiveEnvironment(meta);
 const zones=parseZones(meta[ZONE_SCENE_KEY]),walls=nativeWallSegments(items,local);
 const compatibility=visionCompatibilityStatus(parseFogCompatibility(meta[FOG_COMPAT_KEY]),fogIndicators(items,local,filled),walls!==null);
 const architecture=parseArchitecture(meta[ARCHITECTURE_KEY]);
 const scene={solar:environment.solar,zones,weather:environment.weather,sightLimit:architecture?.sightLimit,sceneConcealment:architecture?.sceneConcealment,ambient:environment.ambient,baseAmbient:parseAmbient(meta[VISION_AMBIENT_KEY]),contextExpiresAt:environment.context?.expiresAt,lights:resolveSceneLights(scheduledLights(parseLights(meta[LIGHT_SCENE_KEY]),isLightDaytime(meta)),items,dpi,scale.raw,local,zones),walls,grid:{dpi,rawScale:scale.raw}};
 return {gm:true as const,compatibility,nativeSetup:{walls:architecture?.native===true,playerVision:architecture?.playerVision===true,filled},tokens:tokens.map(t=>({...t,nativeSignal:nativeLightSignal(t.id,local)})),scene};
}
export type VisionSnapshot=NonNullable<Awaited<ReturnType<typeof readVisionSnapshot>>>;
