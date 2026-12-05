import type {InitiativeEncounterState} from "../../initiative/initiativeTypes";
export function rangeParticipantMap(state:InitiativeEncounterState|null|undefined){
 return new Map((state?.participants??[]).flatMap(p=>p.sourceItemId?[[p.sourceItemId,p] as const]:[]));
}
export function rangeParticipantVisible(p:{isActive:boolean;isHiddenFromPlayers:boolean}|undefined,visible:boolean,isGm:boolean){
 return !!p&&p.isActive&&visible&&(isGm||!p.isHiddenFromPlayers);
}
export function rangeParticipantListed(p:{isActive:boolean;isHiddenFromPlayers:boolean}|undefined,visible:boolean,isGm:boolean){
 return !!p&&(isGm||rangeParticipantVisible(p,visible,false));
}
export function uniqueArrowOwner(source:string,target:string,otherEnabled:boolean){
 return !otherEnabled||source.localeCompare(target)<0;
}
