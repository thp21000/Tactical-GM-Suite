import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {readEmbeddedStatToken,isStatTokenTrackedItem} from "../../stats/services/statTokenSceneLinks";
import {isSupportedTacticalTokenItem} from "../../../core/tokens/tokenEligibility";
import type {GameSystemPreference} from "../../../core/config/appOptions";
import {readGameSystem} from "../../../core/preferences/roomGameSystem";
import {isZeroHitPoints,defeatedForRules} from "./initiativeHealth";
import {normalizeParticipantType,reconcileDefeated,reconcileParticipantTypes,removeUntrackedParticipants,sortEncounter} from "./initiativeEncounter";
import {INITIATIVE_PROFILE_KEY,INITIATIVE_VISIBILITY_KEY,readInitiativeProfile,profileForParticipant,initiativeVisibility} from "./initiativeTokenProfile";
import {initiativeTurnKey} from "./initiativeTurnPresentationModel";
import {RANGE_TOKEN_PROFILE_KEY,DND_RANGE_TOKEN_PROFILE_KEY,readRangeTokenProfile} from "../../range/services/rangeTokenProfile";
import type {InitiativeEncounterState,InitiativeParticipantInput} from "../initiativeTypes";

export async function refreshEncounterHealth(state:InitiativeEncounterState,selectedSystem?:GameSystemPreference):Promise<InitiativeEncounterState>{
  if(!OBR.isAvailable||!OBR.isReady||!await OBR.scene.isReady())return state;
  const system=selectedSystem??await readGameSystem();
  if(state.rulesSystem!==system)state=sortEncounter({...state,rulesSystem:system});
  if(!state.participants.length)return state;
  const ids=state.participants.flatMap(p=>p.sourceItemId?[p.sourceItemId]:[]);
  if(!ids.length)return state;
  const items=(await OBR.scene.items.getItems(ids)).filter(isSupportedTacticalTokenItem);
  const tracked=removeUntrackedParticipants(state,new Set(items.filter(item=>!isStatTokenTrackedItem(item)).map(item=>item.id)));
  const profiles=items.map(item=>({id:item.id,token:readEmbeddedStatToken(item)}));
  const typed=reconcileParticipantTypes(tracked,new Map(profiles.map(({id,token})=>[id,normalizeParticipantType(token?.tokenType)])));
  return reconcileDefeated(typed,new Map(profiles.map(({id,token})=>{
    const p=typed.participants.find(p=>p.sourceItemId===id);
    return [id,defeatedForRules(isZeroHitPoints(token?.trackers??[]),p?.type??"other",system,p?.dndZeroPolicy)];
  })));
}

export function initiativeInputForItem(item:Item):InitiativeParticipantInput{
  const token=readEmbeddedStatToken(item);
  const saved=readInitiativeProfile(item.metadata);
  return {...saved,sourceItemId:item.id,name:saved?.name||token?.name||item.name||"Token",type:normalizeParticipantType(token?.tokenType),initiative:saved?.initiative??0,conditions:[]};
}

export async function syncInitiativeItems(previous:InitiativeEncounterState,next:InitiativeEncounterState):Promise<void>{
  if(!OBR.isAvailable||!OBR.isReady||!await OBR.scene.isReady())return;
  const previousById=new Map(previous.participants.flatMap(p=>p.sourceItemId?[[p.sourceItemId,p] as const]:[]));
  const nextById=new Map(next.participants.flatMap(p=>p.sourceItemId?[[p.sourceItemId,p] as const]:[]));
  const sceneItems=(await OBR.scene.items.getItems()).filter(isSupportedTacticalTokenItem);
  const turnChanged=initiativeTurnKey(previous)!==initiativeTurnKey(next);
  const dirty=sceneItems.filter(item=>{
    if(turnChanged&&(readRangeTokenProfile(item.metadata).turnControls||readRangeTokenProfile(item.metadata,"DND5E").turnControls))return true;
    if(!previousById.has(item.id)&&!nextById.has(item.id)&&typeof item.metadata[INITIATIVE_VISIBILITY_KEY]!=="boolean")return false;
    const p=nextById.get(item.id)??previousById.get(item.id);
    const v=initiativeVisibility(item.visible,item.metadata[INITIATIVE_VISIBILITY_KEY],nextById.get(item.id)?.isActive===false);
    return (p&&JSON.stringify(profileForParticipant(p))!==JSON.stringify(readInitiativeProfile(item.metadata)))||v.visible!==item.visible||v.marker!==item.metadata[INITIATIVE_VISIBILITY_KEY];
  });
  if(!dirty.length)return;
  await OBR.scene.items.updateItems(dirty.map(item=>item.id),drafts=>{
    for(const item of drafts){
      if(turnChanged)for(const [system,key] of [["PF2E",RANGE_TOKEN_PROFILE_KEY],["DND5E",DND_RANGE_TOKEN_PROFILE_KEY]] as const){
        const range=readRangeTokenProfile(item.metadata,system);
        if(range.turnControls){const {turnControls,...persistent}=range;item.metadata[key]=JSON.parse(JSON.stringify(persistent));}
      }
      const p=nextById.get(item.id)??previousById.get(item.id);
      if(p)item.metadata[INITIATIVE_PROFILE_KEY]=JSON.parse(JSON.stringify(profileForParticipant(p)));
      const v=initiativeVisibility(item.visible,item.metadata[INITIATIVE_VISIBILITY_KEY],nextById.get(item.id)?.isActive===false);
      item.visible=v.visible;
      if(v.marker===undefined)delete item.metadata[INITIATIVE_VISIBILITY_KEY];
      else item.metadata[INITIATIVE_VISIBILITY_KEY]=v.marker;
    }
  });
}
