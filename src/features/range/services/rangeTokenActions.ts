import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {isSupportedTacticalTokenItem} from "../../../core/tokens/tokenEligibility";
import {isStatTokenTrackedItem} from "../../stats/services/statTokenSceneLinks";
import {RANGE_TOKEN_PROFILE_KEY,readRangeTokenProfile,type RangeTokenProfile} from "./rangeTokenProfile";
export const RANGE_POINT_TOOL="fr.quentin.tactical-gm-suite/range-point";
export const RANGE_POINT_MODE=RANGE_POINT_TOOL+"/mode";
export const isRangeTracked=(item:Item)=>isSupportedTacticalTokenItem(item)&&isStatTokenTrackedItem(item);
export async function updateRangeToken(id:string,patch:Partial<RangeTokenProfile>){
 if(await OBR.player.getRole()!=="GM")throw Error("GM only");
 await OBR.scene.items.updateItems([id],drafts=>{
  for(const item of drafts){
   if(!isRangeTracked(item))continue;
   const next=readRangeTokenProfile({[RANGE_TOKEN_PROFILE_KEY]:{...readRangeTokenProfile(item.metadata),...patch}});
   item.metadata[RANGE_TOKEN_PROFILE_KEY]=JSON.parse(JSON.stringify(next));
  }
 });
}
export async function setRangeOrigin(id:string){
 if(await OBR.player.getRole()!=="GM")throw Error("GM only");
 const items=(await OBR.scene.items.getItems()).filter(isSupportedTacticalTokenItem);
 if(!items.some(i=>i.id===id&&isRangeTracked(i)))return;
 const ids=items.filter(i=>i.id===id||readRangeTokenProfile(i.metadata).originAt>0).map(i=>i.id);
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
 await OBR.tool.setMetadata(RANGE_POINT_TOOL,{tokenId:id});
 // The public SDK activates a mode, not a toolbar tool. The UI also explicitly
 // tells the GM to select the dedicated tool before clicking the map.
 await OBR.tool.activateMode(RANGE_POINT_TOOL,RANGE_POINT_MODE).catch(()=>undefined);
}
