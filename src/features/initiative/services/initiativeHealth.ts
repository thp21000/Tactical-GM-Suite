import type {StatTracker,StatTokenType} from "../../stats/statTypes";
import {readStatVitals,qualitativeHealth,type StatVitals,type HealthState} from "../../stats/services/statVitals.ts";
export {healthState,type HealthState} from "../../stats/services/statVitals.ts";
export type ParticipantVitals=({kind:"exact"}&StatVitals)|{kind:"qualitative";health?:HealthState};
export function readHitPoints(trackers:readonly StatTracker[]){return readStatVitals(trackers).hp;}
export function isZeroHitPoints(trackers:readonly StatTracker[]):boolean{return readHitPoints(trackers)?.current===0;}
// Keep the established initiative policy, distinct from Stat Dock visibility.
// This projection is ready to consume a separately stored GM vitals source.
export function projectParticipantVitals(vitals:StatVitals,type:StatTokenType|undefined,isGm:boolean):ParticipantVitals{
 if(!isGm&&type!=="pc"&&type!=="npc")return {kind:"qualitative",health:qualitativeHealth(vitals)};
 return {kind:"exact",ac:vitals.ac,hp:vitals.hp,tempHp:vitals.tempHp};
}
export function participantVitals(trackers:readonly StatTracker[],type:StatTokenType|undefined,isGm:boolean):ParticipantVitals{
 return projectParticipantVitals(readStatVitals(trackers),type,isGm);
}
// At zero HP, a D&D PC still has turns for death saving throws. The GM can
// retain other creatures or explicitly declare death; HP alone is not death.
export function defeatedForRules(zeroHp:boolean,type:string,system:string,policy?:string):boolean{
 if(system!=="DND5E")return zeroHp;
 if(policy==="dead")return true;
 if(policy==="keep"||type==="pc")return false;
 return zeroHp;
}
