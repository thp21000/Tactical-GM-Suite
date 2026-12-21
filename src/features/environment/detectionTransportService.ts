import OBR,{isImage,type Item} from "@owlbear-rodeo/sdk";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {readTokenPlayerAssignment} from "../../core/tokens/tokenPlayerAssignment";
import {readEmbeddedStatToken} from "../stats/services/statTokenSceneLinks";
import {hasActiveVision} from "./visionProfileModel";
import {readGameSystem} from "../../core/preferences/roomGameSystem";
import {detectionScope,loadDetection} from "./detectionStorage";
import {parseDetectionArt} from "./detectionArtModel";
import {attachApprovedDetectionArt,buildDetectionBrief,projectApprovedDetection,maskedDetectionCandidates,type MaskedDetectionCandidate,type DetectionBrief} from "./creatureDetectionModel";
import {authorizeDetectionRequest,authorizeDetectionResponse,parseDetectionContext,sealDetectionBrief,DETECTION_TRANSPORT_CHANNEL,type DetectionRequest,type DetectionContext} from "./detectionTransportModel";
const eligible=(item:Item|undefined):item is Item=>!!item&&isSupportedTacticalTokenItem(item)&&item.visible===true&&!readEmbeddedStatToken(item)?.isHiddenFromPlayers;
export async function transportIdentity(c:DetectionContext,role:"GM"|"PLAYER",current:()=>boolean){
 if(!current()||!parseDetectionContext(c)||!OBR.isAvailable||!OBR.isReady||OBR.room.id!==c.room||!await OBR.scene.isReady()||await OBR.player.getRole()!==role||await readGameSystem()!==c.system||!current())throw Error("transportScope");
 const connection=await OBR.player.getConnectionId(),self=await OBR.player.getId();
 if(connection!==(role==="GM"?c.gmConnection:c.playerConnection)||!current()||!parseDetectionContext(c)||OBR.room.id!==c.room)throw Error("transportConnection");
 return {connection,self};
}
export async function validateRequest(request:DetectionRequest,sender:string,current:()=>boolean){
 const c=request.context,identity=await transportIdentity(c,"GM",current);
 const [party,items]=await Promise.all([OBR.party.getPlayers(),OBR.scene.items.getItems([c.observer])]);
 const item=items.find(i=>i.id===c.observer),player=party.find(p=>p.connectionId===sender);
 if(!authorizeDetectionRequest(c,sender,OBR.room.id,identity.connection,party,item&&readTokenPlayerAssignment(item)?.playerId,eligible(item)&&hasActiveVision(item.metadata,c.system))||!player||!item||!current())throw Error("transportUnauthorized");
 return {playerId:player.id,playerName:player.name,observerName:item.name};
}
export async function validateResponse(c:DetectionContext,sender:string,current:()=>boolean){
 const identity=await transportIdentity(c,"PLAYER",current);
 const [party,items]=await Promise.all([OBR.party.getPlayers(),OBR.scene.items.getItems([c.observer])]);
 const item=items.find(i=>i.id===c.observer);
 if(!authorizeDetectionResponse(c,sender,OBR.room.id,identity.connection,party,eligible(item)&&hasActiveVision(item.metadata,c.system)&&readTokenPlayerAssignment(item)?.playerId===identity.self)||!current())throw Error("transportUnauthorized");
}
async function readBriefInputs(c:DetectionContext,current:()=>boolean){
 const scope=await detectionScope(c.system,current);
 const [items,dpi,records]=await Promise.all([OBR.scene.items.getItems(),OBR.scene.grid.getDpi(),loadDetection(scope,current)]);
 const observer=items.find(i=>i.id===c.observer);
 if(!eligible(observer)||!hasActiveVision(observer.metadata,c.system)||!current())throw Error("transportObserver");
 const targets=items.filter(isSupportedTacticalTokenItem).map(i=>({id:i.id,name:i.name,position:i.position,visible:i.visible,hidden:readEmbeddedStatToken(i)?.isHiddenFromPlayers===true}));
 return {records,targets,observer,dpi,items};
}
export async function listMaskedDetectionCandidates(request:DetectionRequest,sender:string,current:()=>boolean){
 await validateRequest(request,sender,current);
 const c=request.context,{records,targets,items}=await readBriefInputs(c,current);
 await validateRequest(request,sender,current);
 return withCandidateArt(maskedDetectionCandidates(records,c.observer,targets),items);
}
function withCandidateArt(candidates:MaskedDetectionCandidate[],items:Item[]){
 return candidates.map(c=>{
  const item=items.find(i=>i.id===c.id);
  if(c.state!=="observed"||!item||!isImage(item))return c;
  const art=parseDetectionArt({url:item.image.url,mime:item.image.mime,width:item.image.width,height:item.image.height,dpi:item.grid.dpi,offsetX:item.grid.offset.x,offsetY:item.grid.offset.y,scaleX:item.scale.x,scaleY:item.scale.y,rotation:item.rotation});
  return art?{...c,art}:c;
 });
}
async function freshBrief(c:DetectionContext,approved:readonly MaskedDetectionCandidate[],current:()=>boolean):Promise<DetectionBrief>{
 const {records,targets,observer,dpi,items}=await readBriefInputs(c,current);
 const projection=projectApprovedDetection(records,c.observer,targets,approved);
 const brief=projection&&buildDetectionBrief(projection,observer.position,dpi);
 if(!brief||!current())throw Error("transportBrief");
 const candidates=withCandidateArt(maskedDetectionCandidates(records,c.observer,targets),items);
 if(approved.some(a=>a.art&&JSON.stringify(a.art)!==JSON.stringify(candidates.find(c=>c.id===a.id)?.art)))throw Error("transportArtChanged");
 return attachApprovedDetectionArt(brief,approved,observer.position,dpi);
}
export async function approveDetectionRequest(request:DetectionRequest,sender:string,expected:{playerId:string;playerName:string;observerName:string},approved:readonly MaskedDetectionCandidate[],current:()=>boolean){
 const identity=await validateRequest(request,sender,current);
 if(JSON.stringify(identity)!==JSON.stringify(expected))throw Error("transportChanged");
 const c=request.context,brief=await freshBrief(c,approved,current);
 const envelope=await sealDetectionBrief(brief,request.publicKey,c);
 const again=await freshBrief(c,approved,current),fresh=await validateRequest(request,sender,current);
 if(JSON.stringify(brief)!==JSON.stringify(again)||JSON.stringify(fresh)!==JSON.stringify(expected)||!current()||!parseDetectionContext(c))throw Error("transportChanged");
 await OBR.broadcast.sendMessage(DETECTION_TRANSPORT_CHANNEL,envelope,{destination:"REMOTE"});
}
