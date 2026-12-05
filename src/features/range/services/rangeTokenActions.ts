import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {isSupportedTacticalTokenItem} from "../../../core/tokens/tokenEligibility";
import {readInitiativeState} from "../../initiative/services/initiativeStorage";
import {initiativeTurnKey} from "../../initiative/services/initiativeTurnPresentationModel";
import {rangeParticipantMap} from "./rangeInitiativeMembership";
import {RANGE_TOKEN_PROFILE_KEY,readRangeTokenProfile,type RangeTokenProfile} from "./rangeTokenProfile";
export const RANGE_POINT_TOOL="fr.quentin.tactical-gm-suite/range-point";
export const RANGE_POINT_MODE=RANGE_POINT_TOOL+"/mode";
export const RANGE_SOURCE_MODE=RANGE_POINT_TOOL+"/source";
export async function updateRangeToken(id:string,patch:Partial<RangeTokenProfile>){
 if(await OBR.player.getRole()!=="GM")throw Error("GM only");
 if(!rangeParticipantMap(await readInitiativeState()).has(id))throw Error("Token is not in Initiative");
 await OBR.scene.items.updateItems([id],drafts=>{
  for(const item of drafts){
   if(!isSupportedTacticalTokenItem(item))continue;
   const next=readRangeTokenProfile({[RANGE_TOKEN_PROFILE_KEY]:{...readRangeTokenProfile(item.metadata),...patch}});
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
 if(await OBR.player.getRole()!=="GM")throw Error("GM only");
 const state=await readInitiativeState();
 if(!rangeParticipantMap(state).has(id))throw Error("Token is not in Initiative");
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
