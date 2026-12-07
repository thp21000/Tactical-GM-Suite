import {readBossProfile} from "../../boss/bossModel";
import {isCombatActive} from "./initiativeEncounter";
import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {readEmbeddedStatToken,isStatTokenTrackedItem} from "../../stats/services/statTokenSceneLinks";
import {isSupportedTacticalTokenItem} from "../../../core/tokens/tokenEligibility";
import type {GameSystemPreference} from "../../../core/config/appOptions";
import {readGameSystem} from "../../../core/preferences/roomGameSystem";
import {readStatVitals} from "../../stats/services/statVitals";
import {reconcileEncounterWithProfiles,type InitiativeHealthProfile} from "./initiativeHealthReconcile";
import {normalizeParticipantType} from "./initiativeEncounter";
import {INITIATIVE_PROFILE_KEY,INITIATIVE_VISIBILITY_KEY,readInitiativeProfile,profileForParticipant,initiativeVisibility} from "./initiativeTokenProfile";
import {initiativeTurnKey} from "./initiativeTurnPresentationModel";
import {RANGE_TOKEN_PROFILE_KEY,DND_RANGE_TOKEN_PROFILE_KEY,readRangeTokenProfile} from "../../range/services/rangeTokenProfile";
import type {InitiativeEncounterState,InitiativeParticipantInput} from "../initiativeTypes";

export type InitiativeSceneSnapshot={items:Item[];profiles:ReadonlyMap<string,InitiativeHealthProfile>};
export async function readInitiativeSceneSnapshot():Promise<InitiativeSceneSnapshot|undefined>{
 if(!OBR.isAvailable||!OBR.isReady||!await OBR.scene.isReady())return undefined;
 const items=(await OBR.scene.items.getItems()).filter(isSupportedTacticalTokenItem);
 const profiles=new Map<string,InitiativeHealthProfile>();
 for(const item of items){
  const token=readEmbeddedStatToken(item);
  profiles.set(item.id,{tracked:isStatTokenTrackedItem(item),type:token?.tokenType,vitals:readStatVitals(token?.trackers??[]),nativeHidden:item.visible===false&&typeof item.metadata[INITIATIVE_VISIBILITY_KEY]!=="boolean"});
 }
 return {items,profiles};
}
export function refreshEncounterFromSnapshot(state:InitiativeEncounterState,system:GameSystemPreference,snapshot:InitiativeSceneSnapshot|undefined){
 return snapshot?reconcileEncounterWithProfiles(state,system,snapshot.profiles):state;
}
export async function refreshEncounterHealth(state:InitiativeEncounterState,selectedSystem?:GameSystemPreference):Promise<InitiativeEncounterState>{
 if(!OBR.isAvailable||!OBR.isReady)return state;
 const system=selectedSystem??await readGameSystem();
 return refreshEncounterFromSnapshot(state,system,await readInitiativeSceneSnapshot());
}

export function initiativeInputForItem(item:Item):InitiativeParticipantInput{
  const token=readEmbeddedStatToken(item);
  const saved=readInitiativeProfile(item.metadata);
  return {...saved,sourceItemId:item.id,name:saved?.name||token?.name||item.name||"Token",type:normalizeParticipantType(token?.tokenType),initiative:saved?.initiative??0,conditions:[]};
}

export async function syncInitiativeItems(previous:InitiativeEncounterState,next:InitiativeEncounterState,snapshot?:InitiativeSceneSnapshot,valid:()=>boolean=()=>true):Promise<void>{
  if(!valid())throw Error("Initiative: scene changed");
  if(!OBR.isAvailable||!OBR.isReady||!await OBR.scene.isReady()){if(snapshot)throw Error("Initiative: scene changed");return;}
  const previousById=new Map(previous.participants.flatMap(p=>p.sourceItemId?[[p.sourceItemId,p] as const]:[]));
  const nextById=new Map(next.participants.flatMap(p=>p.sourceItemId?[[p.sourceItemId,p] as const]:[]));
  const sceneItems=snapshot?.items??(await OBR.scene.items.getItems()).filter(isSupportedTacticalTokenItem);
  const turnChanged=initiativeTurnKey(previous)!==initiativeTurnKey(next);
  const starting=!isCombatActive(previous)&&isCombatActive(next);
  const visibilityFor=(item:Item)=>starting&&nextById.get(item.id)?.isActive===true&&!nextById.get(item.id)?.isDefeated&&readBossProfile(item.metadata)?{visible:true,marker:undefined}:initiativeVisibility(item.visible,item.metadata[INITIATIVE_VISIBILITY_KEY],nextById.get(item.id)?.isActive===false,previousById.get(item.id)?.isActive===false&&nextById.get(item.id)?.isActive===true);
  const dirty=sceneItems.filter(item=>{
    if(turnChanged&&(readRangeTokenProfile(item.metadata).turnControls||readRangeTokenProfile(item.metadata,"DND5E").turnControls))return true;
    if(!previousById.has(item.id)&&!nextById.has(item.id)&&typeof item.metadata[INITIATIVE_VISIBILITY_KEY]!=="boolean")return false;
    const p=nextById.get(item.id)??previousById.get(item.id);
    const v=visibilityFor(item);
    return (p&&JSON.stringify(profileForParticipant(p))!==JSON.stringify(readInitiativeProfile(item.metadata)))||v.visible!==item.visible||v.marker!==item.metadata[INITIATIVE_VISIBILITY_KEY];
  });
  if(!dirty.length)return;
  if(await OBR.player.getRole()!=="GM")throw Error("Initiative: GM permission required");
  if(!valid())throw Error("Initiative: scene changed");
  await OBR.scene.items.updateItems(dirty.map(item=>item.id),drafts=>{
    if(!valid())throw Error("Initiative: scene changed");
    for(const item of drafts){
      if(turnChanged)for(const [system,key] of [["PF2E",RANGE_TOKEN_PROFILE_KEY],["DND5E",DND_RANGE_TOKEN_PROFILE_KEY]] as const){
        const range=readRangeTokenProfile(item.metadata,system);
        if(range.turnControls){const {turnControls,...persistent}=range;item.metadata[key]=JSON.parse(JSON.stringify(persistent));}
      }
      const p=nextById.get(item.id)??previousById.get(item.id);
      if(p)item.metadata[INITIATIVE_PROFILE_KEY]=JSON.parse(JSON.stringify(profileForParticipant(p)));
      const v=visibilityFor(item);
      item.visible=v.visible;
      if(v.marker===undefined)delete item.metadata[INITIATIVE_VISIBILITY_KEY];
      else item.metadata[INITIATIVE_VISIBILITY_KEY]=v.marker;
    }
  });
}
