import OBR from "@owlbear-rodeo/sdk";
import {updateEmbeddedStatToken} from "./statEmbeddedProfileActions";
import {canViewerEditTracker,GM_VIEWER} from "./statPermissions";
import {updateTokenTracker} from "./statTokens";
import {changeTrackerValue,toggleTracker,updateTracker} from "./statTrackers";
import type {StatTracker,StatTrackerInput} from "../statTypes";
export type QuickStatChange={delta:number}|{toggle:true}|{input:Partial<StatTrackerInput>};
export function applyQuickStatChange(tracker:StatTracker,change:QuickStatChange):StatTracker{
 if("delta" in change)return changeTrackerValue(tracker,change.delta);
 if("toggle" in change)return toggleTracker(tracker);
 const {current,max,value,enabled}=change.input;
 return updateTracker(tracker,{current,max,value,enabled});
}
export async function changeSceneTracker(itemId:string,trackerId:string,change:QuickStatChange){
 const [role,playerId]=await Promise.all([OBR.player.getRole(),OBR.player.getId()]);
 const viewer=role==="GM"?GM_VIEWER:{role:"player" as const,playerId};
 return updateEmbeddedStatToken(itemId,token=>{
  const tracker=token.trackers.find(t=>t.id===trackerId);
  if(!tracker||token.isTracked===false||!canViewerEditTracker(token,tracker,viewer))throw Error("Tracker modification not permitted");
  return updateTokenTracker(token,trackerId,t=>applyQuickStatChange(t,change));
 },"tracker");
}
