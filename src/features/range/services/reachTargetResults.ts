import type {RangeTrackedItem,RangeGridInfo,RangeMeasurement,RangeMeasurementMode} from "../rangeTypes";
import {createMeasurement} from "./rangeGeometry.ts";
import {classifyReach,type ReachObject} from "./reachModel.ts";

export function reachTargetMeasurements(origin:RangeTrackedItem|undefined,others:readonly RangeTrackedItem[],grid:RangeGridInfo,mode:RangeMeasurementMode="center-to-center"):RangeMeasurement[]{
 if(!origin)return [];
 return others.filter(target=>target.itemId!==origin.itemId).map(target=>createMeasurement(origin,target,grid,{measurementMode:mode==="square-grid"?"square-grid":"center-to-center",defaultUnit:"meters",presets:[]})).sort((a,b)=>a.distancePixels-b.distancePixels||a.target.name.localeCompare(b.target.name));
}
export function reachTargetRows(object:ReachObject,measurements:readonly RangeMeasurement[],grid:RangeGridInfo,system:string="PF2E"){
 return measurements.map(measurement=>({measurement,result:classifyReach(object,measurement,grid,system)}));
}
