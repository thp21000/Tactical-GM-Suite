import type {RangeDistanceUnit,RangeGridInfo,RangeMeasurementMode} from "../rangeTypes";
import {rangeUnits,unitToPixels} from "./rangeUnits.ts";
import {normalizeEquippedReach,type EquippedReach} from "./reachModel.ts";

import type {GameSystemPreference} from "../../../core/config/appOptions";
export const RANGE_TOKEN_PROFILE_KEY="fr.quentin.tactical-gm-suite/range-token-profile";
export const DND_RANGE_TOKEN_PROFILE_KEY=RANGE_TOKEN_PROFILE_KEY+"-dnd5e";
export const rangeProfileKey=(system:GameSystemPreference="PF2E")=>system==="DND5E"?DND_RANGE_TOKEN_PROFILE_KEY:RANGE_TOKEN_PROFILE_KEY;
export type RangePoint={x:number;y:number};
export type RangeTokenProfile={
 speed:number; movementUnit:RangeDistanceUnit; terrain:1|2|3;
 circles:boolean; ribbon:boolean; ribbonPoint?:RangePoint;
 distances:boolean; arrows:boolean; distanceUnit:RangeDistanceUnit; mode:RangeMeasurementMode;
 originAt:number; target:boolean; reachValue:number; reachUnit:RangeDistanceUnit;
 reachObjects:EquippedReach[];
 turnControls?:{key:string;sourceItemId:string;arrows?:boolean;circles?:boolean;reachId?:string|null};
};
const finite=(v:unknown,fallback:number)=>typeof v==="number"&&Number.isFinite(v)&&v>=0?v:fallback;
const unit=(v:unknown,fallback:RangeDistanceUnit)=>rangeUnits.includes(v as RangeDistanceUnit)?v as RangeDistanceUnit:fallback;
export function readRangeTokenProfile(metadata:Record<string,unknown>,system:GameSystemPreference="PF2E"):RangeTokenProfile{
 const dnd=system==="DND5E";
 const p=(metadata[rangeProfileKey(system)]??{}) as Partial<RangeTokenProfile>;
 const point=p.ribbonPoint;
 const turn=p.turnControls;
 const turnControls=turn&&typeof turn.key==="string"&&typeof turn.sourceItemId==="string"?{key:turn.key,sourceItemId:turn.sourceItemId,arrows:typeof turn.arrows==="boolean"?turn.arrows:undefined,circles:typeof turn.circles==="boolean"?turn.circles:undefined,reachId:turn.reachId===null||typeof turn.reachId==="string"?turn.reachId:undefined}:undefined;
 return {speed:finite(p.speed,dnd?30:6),movementUnit:unit(p.movementUnit,dnd?"feet":"grid"),terrain:p.terrain===2||!dnd&&p.terrain===3?p.terrain:1,
 circles:p.circles===true,ribbon:p.ribbon===true,ribbonPoint:point&&Number.isFinite(point.x)&&Number.isFinite(point.y)?{x:point.x,y:point.y}:undefined,
 distances:p.distances===true,arrows:p.arrows===true,distanceUnit:unit(p.distanceUnit,dnd?"feet":"grid"),mode:p.mode==="edge-to-edge"?"edge-to-edge":dnd&&p.mode!=="center-to-center"?"square-grid":"center-to-center",
 originAt:finite(p.originAt,0),target:p.target===true,reachValue:finite(p.reachValue,6),reachUnit:unit(p.reachUnit,"grid"),reachObjects:normalizeEquippedReach(p.reachObjects),...(turnControls?{turnControls}:{})};
}
export function movementMultipliers(system:GameSystemPreference="PF2E"){return system==="DND5E"?[1,2]:[1,2,3];}
export function movementBudget(p:RangeTokenProfile,system:GameSystemPreference="PF2E"){return movementMultipliers(system).map(n=>p.speed*n/(system==="DND5E"?Math.min(2,p.terrain):p.terrain));}
export function movementRadii(p:RangeTokenProfile,grid:RangeGridInfo,system:GameSystemPreference="PF2E"):number[]{
 const radius=unitToPixels(movementBudget(p,system)[0],p.movementUnit,grid);
 return radius!==undefined&&Number.isFinite(radius)&&radius>0?movementMultipliers(system).map(n=>radius*n):[];
}
export function selectedRangeOrigin<T extends {id:string;metadata:Record<string,unknown>}>(items:readonly T[],system:GameSystemPreference="PF2E"):T|undefined{
 return [...items].filter(i=>readRangeTokenProfile(i.metadata,system).originAt>0).sort((a,b)=>readRangeTokenProfile(b.metadata,system).originAt-readRangeTokenProfile(a.metadata,system).originAt||a.id.localeCompare(b.id))[0];
}
