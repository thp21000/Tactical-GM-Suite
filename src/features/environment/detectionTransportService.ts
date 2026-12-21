import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {readTokenPlayerAssignment} from "../../core/tokens/tokenPlayerAssignment";
import {readEmbeddedStatToken} from "../stats/services/statTokenSceneLinks";
import {readGameSystem} from "../../core/preferences/roomGameSystem";
import {detectionScope,loadDetection} from "./detectionStorage";
import {buildDetectionBrief,projectDetection,type DetectionBrief} from "./creatureDetectionModel";
import {authorizeDetectionRequest,authorizeDetectionResponse,parseDetectionContext,sealDetectionBrief,DETECTION_TRANSPORT_CHANNEL,type DetectionRequest,type DetectionContext} from "./detectionTransportModel";
const eligible=(item:Item|undefined):item is Item=>!!item&&isSupportedTacticalTokenItem(item)&&item.visible===true&&!readEmbeddedStatToken(item)?.isHiddenFromPlayers;
export async function transportIdentity(c:DetectionContext,role:"GM"|"PLAYER",current:()=>boolean){
 if(!current()||!parseDetectionContext(c)||!OBR.isAvailable||!OBR.isReady||OBR.room.id!==c.room||!await OBR.scene.isReady()||await OBR.player.getRole()!==role||await readGameSystem()!==c.system||!current())throw Error("transportScope");
 const connection=await OBR.player.getConnectionId(),self=await OBR.player.getId();
 if(connection!==(role==="GM"?c.gmConnection:c.playerConnection)||!current())throw Error("transportConnection");
 return {connection,self};
}
export async function validateRequest(request:DetectionRequest,sender:string,current:()=>boolean){
 const c=request.context,identity=await transportIdentity(c,"GM",current);
 const [party,items]=await Promise.all([OBR.party.getPlayers(),OBR.scene.items.getItems([c.observer])]);
 const item=items.find(i=>i.id===c.observer),player=party.find(p=>p.connectionId===sender);
 if(!authorizeDetectionRequest(c,sender,OBR.room.id,identity.connection,party,item&&readTokenPlayerAssignment(item)?.playerId,eligible(item))||!player||!item||!current())throw Error("transportUnauthorized");
 return {playerId:player.id,playerName:player.name,observerName:item.name};
}
export async function validateResponse(c:DetectionContext,sender:string,current:()=>boolean){
 const identity=await transportIdentity(c,"PLAYER",current);
 const [party,items]=await Promise.all([OBR.party.getPlayers(),OBR.scene.items.getItems([c.observer])]);
 const item=items.find(i=>i.id===c.observer);
 if(!authorizeDetectionResponse(c,sender,OBR.room.id,identity.connection,party,eligible(item)&&readTokenPlayerAssignment(item)?.playerId===identity.self)||!current())throw Error("transportUnauthorized");
}
async function freshBrief(c:DetectionContext,current:()=>boolean):Promise<DetectionBrief>{
 const scope=await detectionScope(c.system,current);
 const [items,dpi,records]=await Promise.all([OBR.scene.items.getItems(),OBR.scene.grid.getDpi(),loadDetection(scope,current)]);
 const observer=items.find(i=>i.id===c.observer);
 if(!eligible(observer)||!current())throw Error("transportObserver");
 const targets=items.filter(isSupportedTacticalTokenItem).map(i=>({id:i.id,name:i.name,position:i.position,visible:i.visible,hidden:readEmbeddedStatToken(i)?.isHiddenFromPlayers===true}));
 const brief=buildDetectionBrief(projectDetection(records,c.observer,targets),observer.position,dpi);
 if(!brief||!current())throw Error("transportBrief");
 return brief;
}
export async function approveDetectionRequest(request:DetectionRequest,sender:string,expected:{playerId:string;playerName:string;observerName:string},current:()=>boolean){
 const identity=await validateRequest(request,sender,current);
 if(JSON.stringify(identity)!==JSON.stringify(expected))throw Error("transportChanged");
 const c=request.context,brief=await freshBrief(c,current);
 const envelope=await sealDetectionBrief(brief,request.publicKey,c);
 const again=await freshBrief(c,current),fresh=await validateRequest(request,sender,current);
 if(JSON.stringify(brief)!==JSON.stringify(again)||JSON.stringify(fresh)!==JSON.stringify(expected)||!current()||!parseDetectionContext(c))throw Error("transportChanged");
 await OBR.broadcast.sendMessage(DETECTION_TRANSPORT_CHANNEL,envelope,{destination:"REMOTE"});
}
