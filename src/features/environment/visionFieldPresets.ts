import type {VisionField} from "./visionProfileModel.ts";
import type {RangeGridInfo} from "../range/rangeTypes";
import {unitToPixels} from "../range/services/rangeUnits.ts";
export const VISION_ANGLE_PRESETS=[360,270,180,120,90,60,30] as const;
export const VISION_DISTANCE_PRESETS=[{id:"near",bright:4,total:6},{id:"standard",bright:9,total:12},{id:"far",bright:18,total:24},{id:"long",bright:30,total:40}] as const;
// Presets are visual authoring conveniences, not game-system rules.
export function visionDistancePreset(id:string):NonNullable<VisionField["limit"]>|null{
 const p=VISION_DISTANCE_PRESETS.find(p=>p.id===id);
 return p?{value:p.total,bright:p.bright,unit:"grid"}:null;
}
export function visionBrightDistance(limit:NonNullable<VisionField["limit"]>){
 return limit.bright??Math.round(limit.value*.86*100)/100;
}
export function visionFieldFalloff(field:VisionField|undefined,radius:number,grid:RangeGridInfo){
 const limit=field?.limit;
 if(!limit||limit.bright===undefined||!Number.isFinite(radius)||radius<=0)return .14;
 const bright=unitToPixels(limit.bright,limit.unit,grid);
 if(bright===undefined||!Number.isFinite(bright))return .14;
 return Math.round(Math.max(0,Math.min(1,1-bright/radius))*10000)/10000;
}
