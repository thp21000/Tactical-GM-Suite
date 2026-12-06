import type {StatTracker,StatTokenType} from "../../stats/statTypes";
import {findRoleTracker} from "../../stats/services/statTrackerRoles.ts";
export type HealthState="healthy"|"light"|"wounded"|"critical"|"defeated";
export type ParticipantVitals={kind:"exact";ac?:number;hp?:{current:number;max:number};tempHp?:number}|{kind:"qualitative";health?:HealthState};
function finite(value:unknown):value is number{return typeof value==="number"&&Number.isFinite(value);}
export function readHitPoints(trackers:readonly StatTracker[]):{current:number;max:number}|undefined{
  const hp=findRoleTracker(trackers,"hp");
  if(!hp||!finite(hp.current)||!finite(hp.max)||hp.max<=0)return undefined;
  return {current:Math.min(hp.max,Math.max(0,hp.current)),max:hp.max};
}
export function healthState(current:number,max:number):HealthState|undefined{
  if(!finite(current)||!finite(max)||max<=0)return undefined;
  if(current<=0)return "defeated";
  const ratio=current/max;
  if(ratio>=.75)return "healthy";
  if(ratio>=.5)return "light";
  if(ratio>=.25)return "wounded";
  return "critical";
}
export function isZeroHitPoints(trackers:readonly StatTracker[]):boolean{
  return readHitPoints(trackers)?.current===0;
}
export function participantVitals(trackers:readonly StatTracker[],type:StatTokenType|undefined,isGm:boolean):ParticipantVitals{
  const hp=readHitPoints(trackers);
  // Initiative's explicit visibility policy, separate from Stat Dock visibility.
  // Non-PC/NPC players receive no numeric fields, including no exact HP ratio.
  if(!isGm&&type!=="pc"&&type!=="npc")return {kind:"qualitative",health:hp?healthState(hp.current,hp.max):undefined};
  const ac=findRoleTracker(trackers,"ac")?.value;
  const tempHp=findRoleTracker(trackers,"tempHp")?.value;
  return {kind:"exact",ac:finite(ac)?ac:undefined,hp,tempHp:finite(tempHp)?tempHp:undefined};
}

// At zero HP, a D&D PC still has turns for death saving throws. The GM can
// retain other creatures or explicitly declare death; HP alone is not death.
export function defeatedForRules(zeroHp:boolean,type:string,system:string,policy?:string):boolean{
 if(system!=="DND5E")return zeroHp;
 if(policy==="dead")return true;
 if(policy==="keep"||type==="pc")return false;
 return zeroHp;
}
