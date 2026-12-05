import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {isSupportedTacticalTokenItem} from "../../../core/tokens/tokenEligibility";
import {readInitiativeState} from "../../initiative/services/initiativeStorage";
import {initiativeTurnKey} from "../../initiative/services/initiativeTurnPresentationModel";
import {canControlRange} from "./rangeControlPermissions";
import {activeRangeTokenId,type TurnRangePatch} from "./rangeTurnModel";
import {rangeParticipantMap} from "./rangeInitiativeMembership";
import {RANGE_TOKEN_PROFILE_KEY,readRangeTokenProfile,type RangeTokenProfile} from "./rangeTokenProfile";
export const RANGE_POINT_TOOL="fr.quentin.tactical-gm-suite/range-point";
export const RANGE_POINT_MODE=RANGE_POINT_TOOL+"/mode";
export const RANGE_SOURCE_MODE=RANGE_POINT_TOOL+"/source";
async function controlContext(id:string){
 const [role,playerId,state]=await Promise.all([OBR.player.getRole(),OBR.player.getId(),readInitiativeState()]);
 const participant=rangeParticipantMap(state).get(id);
 const [item]=await OBR.scene.items.getItems([id]);
 const isGm=role==="GM";
 if(!item||!isSupportedTacticalTokenItem(item)||!canControlRange(isGm,playerId,item,participant))throw Error("Token control not permitted");
 return {isGm,playerId,state,participant};
}
export async function updateRangeToken(id:string,patch:Partial<RangeTokenProfile>){
 const {isGm,playerId,participant}=await controlContext(id);
 const allowed=isGm?patch:Object.fromEntries(Object.entries(patch).filter(([key])=>["arrows","circles","ribbon","ribbonPoint","distances","distanceUnit","mode","movementUnit","terrain","speed"].includes(key)));

 await OBR.scene.items.updateItems([id],drafts=>{
  for(const item of drafts){
   if(!isSupportedTacticalTokenItem(item)||!canControlRange(isGm,playerId,item,participant))continue;
   const next=readRangeTokenProfile({[RANGE_TOKEN_PROFILE_KEY]:{...readRangeTokenProfile(item.metadata),...allowed}});
   item.metadata[RANGE_TOKEN_PROFILE_KEY]=JSON.parse(JSON.stringify(next));
  }
 });
}
export async function setRangeOrigin(id:string){
 if(await OBR.player.getRole()!=="GM")throw Error("GM only");
 const members=rangeParticipantMap(await readInitiativeState());
 if(!members.has(id))throw Error("Token is not in Initiative");
 const items=(await OBR.scene.items.getItems()).filter(isSupportedTacticalTokenItem);
 if(!items.some(i=>i.id===id))return;
 const ids=items.filter(i=>i.id===id||members.has(i.id)&&readRangeTokenProfile(i.metadata).originAt>0).map(i=>i.id);
 const stamp=Date.now();
 await OBR.scene.items.updateItems(ids,drafts=>{
  for(const item of drafts){
   const p=readRangeTokenProfile(item.metadata);
   item.metadata[RANGE_TOKEN_PROFILE_KEY]=JSON.parse(JSON.stringify({...p,originAt:item.id===id?stamp:0,target:item.id===id?false:p.target}));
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
 if(!rangeParticipantMap(await readInitiativeState()).has(id))throw Error("Token is not in Initiative");
 await OBR.scene.items.updateItems([id],drafts=>{
  for(const item of drafts){
   if(!isSupportedTacticalTokenItem(item))continue;
   const profile=readRangeTokenProfile(item.metadata);
   const next=readRangeTokenProfile({[RANGE_TOKEN_PROFILE_KEY]:{...profile,reachObjects:change(profile.reachObjects)}});
   item.metadata[RANGE_TOKEN_PROFILE_KEY]=JSON.parse(JSON.stringify(next));
  }
 });
}

// Both MJ and assigned player use the same per-item temporary turn controls.
export async function updateRangeTurnToken(id:string,key:string,patch:TurnRangePatch){
 const {isGm,playerId,state,participant}=await controlContext(id);
 if(initiativeTurnKey(state)!==key||activeRangeTokenId(state)!==id)throw Error("Turn changed");
 await OBR.scene.items.updateItems([id],drafts=>{
  for(const item of drafts){
   if(!canControlRange(isGm,playerId,item,participant))continue;
   const p=readRangeTokenProfile(item.metadata);
   if(typeof patch.reachId==="string"&&!p.reachObjects.some(o=>o.id===patch.reachId))throw Error("Unknown equipped object");
   const old=p.turnControls?.key===key&&p.turnControls.sourceItemId===id?p.turnControls:undefined;
   item.metadata[RANGE_TOKEN_PROFILE_KEY]=JSON.parse(JSON.stringify({...p,turnControls:{...old,key,sourceItemId:id,...patch}}));
  }
 });
}
export async function toggleRangeReach(id:string,objectId:string,show:boolean){
 const {isGm,playerId,participant}=await controlContext(id);
 await OBR.scene.items.updateItems([id],drafts=>{
  for(const item of drafts){
   if(!canControlRange(isGm,playerId,item,participant))continue;
   const p=readRangeTokenProfile(item.metadata);
   item.metadata[RANGE_TOKEN_PROFILE_KEY]=JSON.parse(JSON.stringify({...p,reachObjects:p.reachObjects.map(o=>o.id===objectId?{...o,show}:o)}));
  }
 });
}
