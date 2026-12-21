import {assessCreatureDetection} from "./creatureDetectionModel.ts";
import {diagnoseVision,type VisionProfile,type VisionDiagnosis} from "./visionProfileModel.ts";
import {effectiveVisionProfile,visualConditions,type VisionConditionRef} from "./visionConditionModel.ts";
import type {LightPoint} from "./lightModel.ts";
type Input=Parameters<typeof diagnoseVision>[0];
export type ComparisonScene=Pick<Input,"grid"|"solar"|"zones"|"ambient"|"lights"|"walls"|"weather"|"sightLimit"|"sceneConcealment">;
export type ComparisonObserver={id:string;name:string;visible:boolean;configured:boolean;profile:VisionProfile;conditions:VisionConditionRef[];position:LightPoint;rotation:number;assignment?:{playerId?:string}};
export type ComparisonTarget={id:string;position:LightPoint;visible:boolean;hidden?:boolean;conditions:VisionConditionRef[]};
export const COMPARISON_LIMIT=24;
export type ComparisonReason="blind"|"wall"|"field"|"invisible"|"magical"|"unknownWalls"|"unknownLight"|"unknownRange"|"unknownField"|"dazzled"|"dark"|"dim"|"normal"|"unknown";
function reason(d:VisionDiagnosis,observer:ReturnType<typeof effectiveVisionProfile>,target:ReturnType<typeof visualConditions>):ComparisonReason{
 if(observer.effective.blinded)return "blind";
 if(d.blocked===true)return "wall";
 if(d.field==="outsideAngle"||d.field==="outsideRange")return "field";
 if(target.invisible)return "invisible";
 if(d.result?.visibility==="blocked"&&d.darkness!=="none"&&d.darkness!=="exception")return "magical";
 if(d.result===null){
  if(d.field==="unknown")return "unknownField";
  if(d.blocked===null)return "unknownWalls";
  if(d.rangeUnknown)return "unknownRange";
  if(d.effective===null)return "unknownLight";
  return "unknown";
 }
 if(observer.state.dazzled&&d.result.visibility==="concealed")return "dazzled";
 if(d.effective==="dark")return "dark";
 if(d.effective==="dim")return "dim";
 return "normal";
}
// GM-only callers. Never derive player fog or apply per-target manual exceptions.
export function compareTargetVision(system:Input["system"],scene:ComparisonScene,target:ComparisonTarget,observers:readonly ComparisonObserver[]){
 if(!target.visible||![target.position.x,target.position.y].every(Number.isFinite))return {total:0,rows:[]};
 const candidates=observers.filter(o=>o.id!==target.id&&o.visible&&(o.configured||!!o.assignment?.playerId)&&[o.position.x,o.position.y].every(Number.isFinite))
  .map(o=>({o,d:Math.hypot(o.position.x-target.position.x,o.position.y-target.position.y)}))
  .sort((a,b)=>a.d-b.d||a.o.id.localeCompare(b.o.id));
 const targetState=visualConditions(system,target.conditions);
 return {total:candidates.length,rows:candidates.slice(0,COMPARISON_LIMIT).map(({o})=>{
  const observer=effectiveVisionProfile(o.profile,o.conditions,system);
  const diagnosis=diagnoseVision({...scene,system,profile:o.profile,observer:o.position,observerRotation:o.rotation,observerConditions:o.conditions,target:target.position,targetConditions:target.conditions,magicalDarkness:false});
  return {id:o.id,name:o.name,sense:observer.effective.sense,diagnosis,detection:assessCreatureDetection({system,diagnosis,targetVisible:target.visible,targetHidden:target.hidden,targetConditions:target.conditions}),reason:reason(diagnosis,observer,targetState)};
 })};
}
