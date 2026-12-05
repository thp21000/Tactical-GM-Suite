import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {readEmbeddedStatToken} from "../../stats/services/statTokenSceneLinks";
import {isSupportedTacticalTokenItem} from "../../../core/tokens/tokenEligibility";
import {isZeroHitPoints} from "./initiativeHealth";
import {reconcileDefeated} from "./initiativeEncounter";
import type {InitiativeEncounterState,InitiativeParticipantType} from "../initiativeTypes";
export async function refreshEncounterHealth(state:InitiativeEncounterState):Promise<InitiativeEncounterState>{
  if(!OBR.isAvailable||!OBR.isReady||!state.participants.length||!await OBR.scene.isReady())return state;
  const ids=state.participants.flatMap(p=>p.sourceItemId?[p.sourceItemId]:[]);
  if(!ids.length)return state;
  const items=await OBR.scene.items.getItems(ids);
  return reconcileDefeated(state,new Map(items.filter(isSupportedTacticalTokenItem).map(item=>[item.id,isZeroHitPoints(readEmbeddedStatToken(item)?.trackers??[])])));
}
export function initiativeInputForItem(item:Item){
  const token=readEmbeddedStatToken(item);
  const type:InitiativeParticipantType=token?.tokenType==="pc"?"pc":token?.tokenType==="npc"?"npc":token?.tokenType==="enemy"?"creature":token?.tokenType==="trap"?"hazard":"unknown";
  return {sourceItemId:item.id,name:token?.name||item.name||"Token",type,initiative:0,conditions:[]};
}
