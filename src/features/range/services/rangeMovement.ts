import type {RangeDistanceUnit,RangeMeasurement} from "../rangeTypes";
import {distanceInUnit} from "./rangeUnits.ts";
export function movementBudget(speed:number,actions:number):number|undefined{
 if(!Number.isFinite(speed)||speed<0||!Number.isInteger(actions)||actions<1||actions>3)return undefined;
 return speed*actions;
}
export function movementResult(measurement:RangeMeasurement,unit:RangeDistanceUnit,speed:number,actions:number,terrain:1|2|3){
 const distance=distanceInUnit(measurement,unit),budget=movementBudget(speed,actions);
 if(distance===undefined||budget===undefined||measurement.usedCenterFallback||![1,2,3].includes(terrain))return undefined;
 const cost=distance*terrain,remaining=budget-cost;
 return {distance,budget,cost,remaining,reachable:remaining>=-1e-8,requiredActions:speed>0?Math.ceil(Math.max(0,cost-1e-8)/speed):cost===0?0:undefined};
}
