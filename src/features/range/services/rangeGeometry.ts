import type { BoundingBox } from "@owlbear-rodeo/sdk";
import type { RangeGridInfo, RangeMeasurement, RangePreferences, RangeTrackedItem } from "../rangeTypes";
import { convertGridToFeet, convertGridToMeters, parseGridScale, unitToPixels, validDpi } from "./rangeUnits.ts";

type Point={x:number;y:number};
type SimpleBounds=NonNullable<RangeTrackedItem["bounds"]>;
export function getBoundsCenter(bounds:SimpleBounds|BoundingBox):Point{
  if("center" in bounds)return {x:bounds.center.x,y:bounds.center.y};
  return {x:bounds.minX+bounds.width/2,y:bounds.minY+bounds.height/2};
}
export function normalizeObrBounds(bounds:BoundingBox):SimpleBounds{
  return {minX:bounds.min.x,minY:bounds.min.y,maxX:bounds.max.x,maxY:bounds.max.y,width:bounds.width,height:bounds.height};
}
export function getDistancePixels(a:Point,b:Point):number{return Math.hypot(a.x-b.x,a.y-b.y);}
export function getEdgeToEdgeDistancePixels(originBounds?:SimpleBounds,targetBounds?:SimpleBounds):number{
  if(!originBounds||!targetBounds)return 0;
  const dx=Math.max(0,targetBounds.minX-originBounds.maxX,originBounds.minX-targetBounds.maxX);
  const dy=Math.max(0,targetBounds.minY-originBounds.maxY,originBounds.minY-targetBounds.maxY);
  return Math.hypot(dx,dy);
}
// D&D 2014 square-grid range counts the shortest number of occupied squares.
// Bounds are used for larger tokens; for ungridded points / unavailable bounds
// the Chebyshev center distance is an estimate, never a pathfinding claim.
export function squareGridDistance(origin:RangeTrackedItem,target:RangeTrackedItem,dpi:number):number{
 const a=origin.bounds,b=target.bounds;
 if(a&&b&&[a.width,a.height,b.width,b.height].every(n=>n>=dpi*.99)){
  const dx=Math.max(0,Math.max(b.minX-a.maxX,a.minX-b.maxX)+dpi);
  const dy=Math.max(0,Math.max(b.minY-a.maxY,a.minY-b.maxY)+dpi);
  return Math.max(dx,dy);
 }
 return Math.max(Math.abs(origin.center.x-target.center.x),Math.abs(origin.center.y-target.center.y));
}
export function createMeasurement(origin:RangeTrackedItem,target:RangeTrackedItem,gridInfo:RangeGridInfo,preferences:RangePreferences):RangeMeasurement{
  const edge=preferences.measurementMode==="edge-to-edge";
  const usedCenterFallback=edge&&(!origin.bounds||!target.bounds);
  const square=preferences.measurementMode==="square-grid"&&gridInfo.gridType==="SQUARE"&&validDpi(gridInfo.dpi);
  const distancePixels=square?squareGridDistance(origin,target,gridInfo.dpi!):edge&&!usedCenterFallback?getEdgeToEdgeDistancePixels(origin.bounds,target.bounds):getDistancePixels(origin.center,target.center);
  const distanceGrid=validDpi(gridInfo.dpi)?distancePixels/gridInfo.dpi:undefined;
  const scale=parseGridScale(gridInfo.rawScale);
  const preset=preferences.presets.find(p=>p.id===preferences.selectedPresetId);
  const threshold=preferences.rangeOverride!==undefined?unitToPixels(preferences.rangeOverride,preferences.rangeOverrideUnit??preferences.defaultUnit,gridInfo):preset?unitToPixels(preset.value,preset.unit,gridInfo):undefined;
  const status=threshold===undefined||usedCenterFallback?"unknown":distancePixels<=threshold+1e-8?"in-range":"out-of-range";
  return {id:origin.itemId+"-"+target.itemId,origin,target,distancePixels,distanceGrid,distanceFeet:convertGridToFeet(distanceGrid,scale),distanceMeters:convertGridToMeters(distanceGrid,scale),usedCenterFallback,selectedPresetId:preferences.selectedPresetId,status};
}
