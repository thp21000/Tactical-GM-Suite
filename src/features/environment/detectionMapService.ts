import OBR,{buildPath,buildImage,Command,type Item} from "@owlbear-rodeo/sdk";
import {MODULE_IDS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {readTokenPlayerAssignment} from "../../core/tokens/tokenPlayerAssignment";
import {readEmbeddedStatToken} from "../stats/services/statTokenSceneLinks";
import {hasActiveVision} from "./visionProfileModel";
import {DETECTION_TTL_MS,type DetectionContext} from "./detectionTransportModel";
import {DETECTION_MAP_OWNER,detectionMapOwned,planDetectionMapMarkers,planIdentifiedDetectionMarkers,planDetectionArtMarkers,MAX_DETECTION_MAP_MARKERS,detectionMapHeartbeatKey,detectionMapHeartbeatValid,DETECTION_MAP_HEARTBEAT_MS} from "./detectionMarkerModel";
import type {DetectionBrief} from "./creatureDetectionModel";
type Commands=Parameters<ReturnType<typeof buildPath>["commands"]>[0];
const moduleEnabled=()=>readPreferences().moduleStates[MODULE_IDS.VISION]===true;
const readHeartbeat=(room:string,connection:string):unknown=>{try{return JSON.parse(localStorage.getItem(detectionMapHeartbeatKey(room,connection))??"null");}catch{return null;}};
export function touchDetectionMapHeartbeat(c:DetectionContext,session:string){
 const now=Date.now(),expires=c.issued+DETECTION_TTL_MS;if(expires<=now||OBR.room.id!==c.room||!moduleEnabled())return false;
 try{localStorage.setItem(detectionMapHeartbeatKey(c.room,c.playerConnection),JSON.stringify({session,expires,until:Math.min(expires,now+DETECTION_MAP_HEARTBEAT_MS)}));return true;}catch{return false;}
}
export function releaseDetectionMapHeartbeat(c:DetectionContext,session:string){try{const old=readHeartbeat(c.room,c.playerConnection) as {session?:unknown}|null;if(old?.session===session)localStorage.removeItem(detectionMapHeartbeatKey(c.room,c.playerConnection));}catch{/* expiry fallback */}}
const ownedSession=(item:Item,session:string)=>detectionMapOwned(item)&&(item.metadata[DETECTION_MAP_OWNER] as {session?:unknown}|undefined)?.session===session;
export async function removeDetectionMapSession(room:string,session:string){
 try{
  if(!OBR.isAvailable||!OBR.isReady||OBR.room.id!==room||!await OBR.scene.isReady())return;
  const items=await OBR.scene.local.getItems(i=>ownedSession(i,session));
  if(OBR.room.id===room&&items.length)await OBR.scene.local.deleteItems(items.map(i=>i.id));
 }catch{/* background expiry sweep is the fallback */}
}
async function anchor(c:DetectionContext,current:()=>boolean){
 const {validateResponse}=await import("./detectionTransportService");
 if(!current())throw Error("markerScope");
 await validateResponse(c,c.gmConnection,current);
 const [items,dpi,self]=await Promise.all([OBR.scene.items.getItems([c.observer]),OBR.scene.grid.getDpi(),OBR.player.getId()]);
 const item=items.find(i=>i.id===c.observer);
 if(!current()||!moduleEnabled()||!item||!isSupportedTacticalTokenItem(item)||!item.visible||!hasActiveVision(item.metadata,c.system)||readEmbeddedStatToken(item)?.isHiddenFromPlayers||readTokenPlayerAssignment(item)?.playerId!==self)throw Error("markerScope");
 return {position:{x:item.position.x,y:item.position.y},dpi};
}
export async function showDetectionMapMarkers(c:DetectionContext,brief:DetectionBrief,session:string,current:()=>boolean,includeAnonymous=true,includeIdentified=false,includeArt=false){
 const expires=c.issued+DETECTION_TTL_MS;
 const tag={v:1,room:c.room,connection:c.playerConnection,session,expires};
 const check=()=>current()&&Date.now()<expires&&OBR.room.id===c.room&&detectionMapHeartbeatValid(readHeartbeat(c.room,c.playerConnection),tag,c.room,c.playerConnection);
 try{
  const a=await anchor(c,check),plan=planDetectionMapMarkers(includeAnonymous?brief:{...brief,markers:[]},a.position,a.dpi),identified=planIdentifiedDetectionMarkers(includeIdentified?{...brief,markers:brief.markers.filter(m=>!includeArt||m.kind!=="observed"||!m.art)}:{...brief,markers:[]},a.position,a.dpi),art=planDetectionArtMarkers(includeArt?brief:{...brief,markers:[]},a.position,a.dpi);
  if(!plan||!identified||!art||plan.points.length+identified.points.length+art.length>MAX_DETECTION_MAP_MARKERS||!check())throw Error("markerPlan");
  const r=plan.radius;
  const commands=[[Command.MOVE,0,-r],[Command.LINE,r,0],[Command.LINE,0,r],[Command.LINE,-r,0],[Command.CLOSE],[Command.MOVE,-r*.25,-r*.25],[Command.LINE,0,-r*.45],[Command.LINE,r*.25,-r*.25],[Command.LINE,0,r*.1],[Command.MOVE,0,r*.43],[Command.LINE,0,r*.52]] as Commands;
  const created:Item[]=plan.points.map(position=>buildPath().commands(commands).position(position).fillColor("#d5a653").fillOpacity(.65).strokeColor("#fff0bf").strokeOpacity(1).strokeWidth(Math.max(1,Math.min(4,r*.12))).layer("CONTROL").locked(true).disableHit(true).metadata({[DETECTION_MAP_OWNER]:tag}).build());
  const ring=Array.from({length:16},(_,i)=>[i===0?Command.MOVE:Command.LINE,Math.cos(i*Math.PI/8)*r,Math.sin(i*Math.PI/8)*r]);
  const identifiedCommands=[...ring,[Command.CLOSE],[Command.MOVE,-r*.45,0],[Command.LINE,r*.45,0],[Command.MOVE,0,-r*.45],[Command.LINE,0,r*.45]] as Commands;
  created.push(...identified.points.map(position=>buildPath().commands(identifiedCommands).position(position).fillColor("#70b68d").fillOpacity(.45).strokeColor("#d9ffe9").strokeOpacity(1).strokeWidth(Math.max(1,Math.min(4,r*.12))).layer("CONTROL").locked(true).disableHit(true).metadata({[DETECTION_MAP_OWNER]:tag}).build()));
  created.push(...art.map(({art:a,position})=>buildImage({url:a.url,mime:a.mime,width:a.width,height:a.height},{dpi:a.dpi,offset:{x:a.offsetX,y:a.offsetY}}).position(position).scale({x:a.scaleX,y:a.scaleY}).rotation(a.rotation).layer("CONTROL").locked(true).disableHit(true).metadata({[DETECTION_MAP_OWNER]:tag}).build()));
  const b=await anchor(c,check);
  if(!check()||JSON.stringify(a)!==JSON.stringify(b))throw Error("markerChanged");
  if(created.length)await OBR.scene.local.addItems(created);
  if(!check()){await removeDetectionMapSession(c.room,session);return null;}
  const after=await anchor(c,check);
  if(!check()||JSON.stringify(a)!==JSON.stringify(after)){await removeDetectionMapSession(c.room,session);return null;}
  return created.length;
 }catch(error){await removeDetectionMapSession(c.room,session);throw error;}
}

export {setupDetectionMapCleanup} from "./detectionMapCleanup";
