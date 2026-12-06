import type {StatTracker} from "../statTypes";
import {normalizeTrackerRole} from "./statTrackerRoles.ts";
export type StatVitals={hp?:{current:number;max:number};ac?:number;tempHp?:number};
export type HealthState="healthy"|"light"|"wounded"|"critical"|"defeated";
const finite=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v);
// Single traversal, explicit roles only. Duplicates are ambiguous.
export function readStatVitals(trackers:readonly StatTracker[]):StatVitals{
 const matches:Partial<Record<"hp"|"ac"|"tempHp",StatTracker|null>>={};
 for(const tracker of trackers){
  const role=normalizeTrackerRole(tracker.visualType,tracker.semanticRole);
  if(role==="none")continue;
  matches[role]=matches[role]===undefined?tracker:null;
 }
 const hp=matches.hp,ac=matches.ac?.value,tempHp=matches.tempHp?.value;
 return {hp:hp&&finite(hp.current)&&finite(hp.max)&&hp.max>0?{current:Math.min(hp.max,Math.max(0,hp.current)),max:hp.max}:undefined,ac:finite(ac)?ac:undefined,tempHp:finite(tempHp)?tempHp:undefined};
}
export function healthState(current:number,max:number):HealthState|undefined{
 if(!finite(current)||!finite(max)||max<=0)return undefined;
 if(current<=0)return "defeated";
 const ratio=current/max;
 return ratio>=.75?"healthy":ratio>=.5?"light":ratio>=.25?"wounded":"critical";
}
export function qualitativeHealth(vitals:StatVitals):HealthState|undefined{
 return vitals.hp?healthState(vitals.hp.current,vitals.hp.max):undefined;
}
