import type {RangeDistanceUnit,RangeGridInfo,RangeMeasurementMode} from "../rangeTypes";
import {rangeUnits,unitToPixels} from "./rangeUnits.ts";
import {normalizeEquippedReach,type EquippedReach} from "./reachModel.ts";

export const RANGE_TOKEN_PROFILE_KEY="fr.quentin.tactical-gm-suite/range-token-profile";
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
export function readRangeTokenProfile(metadata:Record<string,unknown>):RangeTokenProfile{
 const p=(metadata[RANGE_TOKEN_PROFILE_KEY]??{}) as Partial<RangeTokenProfile>;
 const point=p.ribbonPoint;
 const turn=p.turnControls;
 const turnControls=turn&&typeof turn.key==="string"&&typeof turn.sourceItemId==="string"?{key:turn.key,sourceItemId:turn.sourceItemId,arrows:typeof turn.arrows==="boolean"?turn.arrows:undefined,circles:typeof turn.circles==="boolean"?turn.circles:undefined,reachId:turn.reachId===null||typeof turn.reachId==="string"?turn.reachId:undefined}:undefined;
 return {speed:finite(p.speed,6),movementUnit:unit(p.movementUnit,"grid"),terrain:p.terrain===2||p.terrain===3?p.terrain:1,
 circles:p.circles===true,ribbon:p.ribbon===true,ribbonPoint:point&&Number.isFinite(point.x)&&Number.isFinite(point.y)?{x:point.x,y:point.y}:undefined,
 distances:p.distances===true,arrows:p.arrows===true,distanceUnit:unit(p.distanceUnit,"grid"),mode:p.mode==="edge-to-edge"?"edge-to-edge":"center-to-center",
 originAt:finite(p.originAt,0),target:p.target===true,reachValue:finite(p.reachValue,6),reachUnit:unit(p.reachUnit,"grid"),reachObjects:normalizeEquippedReach(p.reachObjects),...(turnControls?{turnControls}:{})};
}
export function movementRadii(p:RangeTokenProfile,grid:RangeGridInfo):number[]{
 const radius=unitToPixels(p.speed/p.terrain,p.movementUnit,grid);
 return radius!==undefined&&Number.isFinite(radius)&&radius>0?[radius,radius*2,radius*3]:[];
}
export function selectedRangeOrigin<T extends {id:string;metadata:Record<string,unknown>}>(items:readonly T[]):T|undefined{
 return [...items].filter(i=>readRangeTokenProfile(i.metadata).originAt>0).sort((a,b)=>readRangeTokenProfile(b.metadata).originAt-readRangeTokenProfile(a.metadata).originAt||a.id.localeCompare(b.id))[0];
}
