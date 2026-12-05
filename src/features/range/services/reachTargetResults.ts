import type {RangeTrackedItem,RangeGridInfo,RangeMeasurement} from "../rangeTypes";
import {createMeasurement} from "./rangeGeometry.ts";
import {classifyReach,type ReachObject} from "./reachModel.ts";

export function reachTargetMeasurements(origin:RangeTrackedItem|undefined,others:readonly RangeTrackedItem[],grid:RangeGridInfo):RangeMeasurement[]{
 if(!origin)return [];
 return others.filter(target=>target.itemId!==origin.itemId).map(target=>createMeasurement(origin,target,grid,{measurementMode:"center-to-center",defaultUnit:"meters",presets:[]})).sort((a,b)=>a.distancePixels-b.distancePixels||a.target.name.localeCompare(b.target.name));
}
export function reachTargetRows(object:ReachObject,measurements:readonly RangeMeasurement[],grid:RangeGridInfo){
 return measurements.map(measurement=>({measurement,result:classifyReach(object,measurement,grid)}));
}
