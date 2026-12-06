import {readGameSystem} from "../../../core/preferences/roomGameSystem";
import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {isSupportedTacticalTokenItem} from "../../../core/tokens/tokenEligibility";
import {readInitiativeState} from "../../initiative/services/initiativeStorage";
import {initiativeTurnKey} from "../../initiative/services/initiativeTurnPresentationModel";
import {canControlRange} from "./rangeControlPermissions";
import {activeRangeTokenId,type TurnRangePatch} from "./rangeTurnModel";
import {rangeParticipantMap} from "./rangeInitiativeMembership";
import {rangeProfileKey,readRangeTokenProfile,type RangeTokenProfile} from "./rangeTokenProfile";
export const RANGE_POINT_TOOL="fr.quentin.tactical-gm-suite/range-point";
export const RANGE_POINT_MODE=RANGE_POINT_TOOL+"/mode";
export const RANGE_SOURCE_MODE=RANGE_POINT_TOOL+"/source";
async function controlContext(id:string){
 const [role,playerId,state,system]=await Promise.all([OBR.player.getRole(),OBR.player.getId(),readInitiativeState(),readGameSystem()]);
 const participant=rangeParticipantMap(state).get(id);
 const [item]=await OBR.scene.items.getItems([id]);
 const isGm=role==="GM";
 if(!item||!isSupportedTacticalTokenItem(item)||!canControlRange(isGm,playerId,item,participant))throw Error("Token control not permitted");
 return {isGm,playerId,state,participant,system,key:rangeProfileKey(system)};
}
export async function updateRangeToken(id:string,patch:Partial<RangeTokenProfile>){
 const {isGm,playerId,participant,system,key}=await controlContext(id);
 const allowed=isGm?patch:Object.fromEntries(Object.entries(patch).filter(([key])=>["arrows","circles","ribbon","ribbonPoint","distances","distanceUnit","mode","movementUnit","terrain","speed"].includes(key)));

 await OBR.scene.items.updateItems([id],drafts=>{
  for(const item of drafts){
   if(!isSupportedTacticalTokenItem(item)||!canControlRange(isGm,playerId,item,participant))continue;
   const next=readRangeTokenProfile({[key]:{...readRangeTokenProfile(item.metadata,system),...allowed}},system);
   item.metadata[key]=JSON.parse(JSON.stringify(next));
  }
 });
}
export async function setRangeOrigin(id:string){
 if(await OBR.player.getRole()!=="GM")throw Error("GM only");
 const system=await readGameSystem(),key=rangeProfileKey(system);
 const members=rangeParticipantMap(await readInitiativeState());
 if(!members.has(id))throw Error("Token is not in Initiative");
 const items=(await OBR.scene.items.getItems()).filter(isSupportedTacticalTokenItem);
 if(!items.some(i=>i.id===id))return;
 const ids=items.filter(i=>i.id===id||members.has(i.id)&&readRangeTokenProfile(i.metadata,system).originAt>0).map(i=>i.id);
 const stamp=Date.now();
 await OBR.scene.items.updateItems(ids,drafts=>{
  for(const item of drafts){
   const p=readRangeTokenProfile(item.metadata,system);
   item.metadata[key]=JSON.parse(JSON.stringify({...p,originAt:item.id===id?stamp:0,target:item.id===id?false:p.target}));
  }
 });
}
export async function prepareRangePoint(id:string){
 const {state}=await controlContext(id);
 await OBR.tool.setMetadata(RANGE_POINT_TOOL,{tokenId:id,turnKey:initiativeTurnKey(state)??""});
 // Only activate a mode if its parent tool is already selected.
 if(await OBR.tool.getActiveTool()===RANGE_POINT_TOOL)await OBR.tool.activateMode(RANGE_POINT_TOOL,RANGE_POINT_MODE);
}

export async function changeReachObjects(id:string,change:(objects:RangeTokenProfile["reachObjects"])=>RangeTokenProfile["reachObjects"]){
 if(await OBR.player.getRole()!=="GM")throw Error("GM only");
 const system=await readGameSystem(),key=rangeProfileKey(system);
 if(!rangeParticipantMap(await readInitiativeState()).has(id))throw Error("Token is not in Initiative");
 await OBR.scene.items.updateItems([id],drafts=>{
  for(const item of drafts){
   if(!isSupportedTacticalTokenItem(item))continue;
   const profile=readRangeTokenProfile(item.metadata,system);
   const next=readRangeTokenProfile({[key]:{...profile,reachObjects:change(profile.reachObjects)}},system);
   item.metadata[key]=JSON.parse(JSON.stringify(next));
  }
 });
}

// Both MJ and assigned player use the same per-item temporary turn controls.
export async function updateRangeTurnToken(id:string,key:string,patch:TurnRangePatch){
 const {isGm,playerId,state,participant,system,key:profileKey}=await controlContext(id);
 if(initiativeTurnKey(state)!==key||activeRangeTokenId(state)!==id)throw Error("Turn changed");
 await OBR.scene.items.updateItems([id],drafts=>{
  for(const item of drafts){
   if(!canControlRange(isGm,playerId,item,participant))continue;
   const p=readRangeTokenProfile(item.metadata,system);
   if(typeof patch.reachId==="string"&&!p.reachObjects.some(o=>o.id===patch.reachId))throw Error("Unknown equipped object");
   const old=p.turnControls?.key===key&&p.turnControls.sourceItemId===id?p.turnControls:undefined;
   item.metadata[profileKey]=JSON.parse(JSON.stringify({...p,turnControls:{...old,key,sourceItemId:id,...patch}}));
  }
 });
}
export async function toggleRangeReach(id:string,objectId:string,show:boolean){
 const {isGm,playerId,participant,system,key}=await controlContext(id);
 await OBR.scene.items.updateItems([id],drafts=>{
  for(const item of drafts){
   if(!canControlRange(isGm,playerId,item,participant))continue;
   const p=readRangeTokenProfile(item.metadata,system);
   item.metadata[key]=JSON.parse(JSON.stringify({...p,reachObjects:p.reachObjects.map(o=>o.id===objectId?{...o,show}:o)}));
  }
 });
}
