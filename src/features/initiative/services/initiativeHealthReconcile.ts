import type {GameSystemPreference} from "../../../core/config/appOptions";
import type {StatTokenType} from "../../stats/statTypes";
import type {StatVitals} from "../../stats/services/statVitals";
import type {InitiativeEncounterState} from "../initiativeTypes";
import {defeatedForRules} from "./initiativeHealth.ts";
import {normalizeParticipantType,reconcileDefeated,reconcileParticipantTypes,removeUntrackedParticipants,sortEncounter,reconcileNativeHidden} from "./initiativeEncounter.ts";
export type InitiativeHealthProfile={tracked:boolean;type?:StatTokenType;vitals:StatVitals;nativeHidden?:boolean};
// Missing scene items are not interpreted as defeated or untracked.
export function reconcileEncounterWithProfiles(state:InitiativeEncounterState,system:GameSystemPreference,profiles:ReadonlyMap<string,InitiativeHealthProfile>):InitiativeEncounterState{
 if(state.rulesSystem!==system)state=sortEncounter({...state,rulesSystem:system});
 const untracked=new Set<string>();
 const types=new Map<string,ReturnType<typeof normalizeParticipantType>>();
 const defeated=new Map<string,boolean>();
 const nativeHidden=new Set<string>();
 for(const p of state.participants){
  if(!p.sourceItemId)continue;
  const profile=profiles.get(p.sourceItemId);if(!profile)continue;
  if(!profile.tracked){untracked.add(p.sourceItemId);continue;}
  if(profile.nativeHidden)nativeHidden.add(p.sourceItemId);
  const type=normalizeParticipantType(profile.type);types.set(p.sourceItemId,type);
  defeated.set(p.sourceItemId,defeatedForRules(profile.vitals.hp?.current===0,type,system,p.dndZeroPolicy));
 }
 return reconcileNativeHidden(reconcileDefeated(reconcileParticipantTypes(removeUntrackedParticipants(state,untracked),types),defeated),nativeHidden);
}
