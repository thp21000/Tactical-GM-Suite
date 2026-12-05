import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {readEmbeddedStatToken} from "../../stats/services/statTokenSceneLinks";
import {isSupportedTacticalTokenItem} from "../../../core/tokens/tokenEligibility";
import {isZeroHitPoints} from "./initiativeHealth";
import {normalizeParticipantType,reconcileDefeated,reconcileParticipantTypes} from "./initiativeEncounter";
import type {InitiativeEncounterState,InitiativeParticipantType} from "../initiativeTypes";
export async function refreshEncounterHealth(state:InitiativeEncounterState):Promise<InitiativeEncounterState>{
  if(!OBR.isAvailable||!OBR.isReady||!state.participants.length||!await OBR.scene.isReady())return state;
  const ids=state.participants.flatMap(p=>p.sourceItemId?[p.sourceItemId]:[]);
  if(!ids.length)return state;
  const items=await OBR.scene.items.getItems(ids);
  const profiles=items.filter(isSupportedTacticalTokenItem).map(item=>({id:item.id,token:readEmbeddedStatToken(item)}));
  const typed=reconcileParticipantTypes(state,new Map(profiles.map(({id,token})=>[id,normalizeParticipantType(token?.tokenType)])));
  return reconcileDefeated(typed,new Map(profiles.map(({id,token})=>[id,isZeroHitPoints(token?.trackers??[])])));
}
export function initiativeInputForItem(item:Item){
  const token=readEmbeddedStatToken(item);
  const type:InitiativeParticipantType=normalizeParticipantType(token?.tokenType);
  return {sourceItemId:item.id,name:token?.name||item.name||"Token",type,initiative:0,conditions:[]};
}
