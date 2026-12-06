import type { InitiativeParticipant } from "../initiativeTypes";
export const INITIATIVE_PROFILE_KEY="fr.quentin.tactical-gm-suite/initiative-profile";
export const INITIATIVE_VISIBILITY_KEY="fr.quentin.tactical-gm-suite/initiative-visibility";
export type InitiativeTokenProfile=Pick<InitiativeParticipant,"name"|"initiative"|"notes"|"groupId"|"groupName"|"isActive"|"isHiddenFromPlayers"|"dndTieOrder"|"dndZeroPolicy">;
export function readInitiativeProfile(metadata:Record<string,unknown>):InitiativeTokenProfile|undefined{
  const p=metadata[INITIATIVE_PROFILE_KEY] as Partial<InitiativeTokenProfile>|undefined;
  if(!p||typeof p.name!=="string"||typeof p.initiative!=="number"||!Number.isFinite(p.initiative))return undefined;
  return {name:p.name,initiative:p.initiative,notes:typeof p.notes==="string"?p.notes:undefined,groupId:typeof p.groupId==="string"&&p.groupId?p.groupId:undefined,groupName:typeof p.groupName==="string"?p.groupName:undefined,isActive:p.isActive!==false,isHiddenFromPlayers:p.isHiddenFromPlayers===true,...(typeof p.dndTieOrder==="number"&&Number.isFinite(p.dndTieOrder)?{dndTieOrder:p.dndTieOrder}:{}),...(p.dndZeroPolicy==="keep"||p.dndZeroPolicy==="dead"?{dndZeroPolicy:p.dndZeroPolicy}:{})};
}
export function profileForParticipant(p:InitiativeParticipant):InitiativeTokenProfile{
  return {name:p.name,initiative:p.initiative,notes:p.notes,groupId:p.groupId,groupName:p.groupName,isActive:p.isActive,isHiddenFromPlayers:p.isHiddenFromPlayers,...(p.dndTieOrder!==undefined?{dndTieOrder:p.dndTieOrder}:{}),...(p.dndZeroPolicy==="keep"||p.dndZeroPolicy==="dead"?{dndZeroPolicy:p.dndZeroPolicy}:{})};
}
export function initiativeVisibility(visible:boolean,marker:unknown,inactive:boolean,reactivating=false):{visible:boolean;marker:boolean|undefined}{
  if(inactive)return {visible:false,marker:typeof marker==="boolean"?marker:visible};
  // Explicit reactivation reveals an inactive participant, including one
  // disabled by native Hide. Removal still restores the original visibility.
  return {visible:reactivating&&typeof marker==="boolean"?true:typeof marker==="boolean"?marker:visible,marker:undefined};
}
