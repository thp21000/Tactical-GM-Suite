import type {VisionSystem} from "./environmentModel.ts";
import type {LightUnit} from "./lightModel.ts";
import type {RangeGridInfo} from "../range/rangeTypes";
import {unitToPixels} from "../range/services/rangeUnits.ts";
import type {VisionConditionRef} from "./visionConditionModel.ts";
export const SPECIAL_SENSES=["seeInvisible","truesight","blindsight","echolocation","tremorsense","scent","hearing","custom"] as const;
export type SpecialSenseKind=typeof SPECIAL_SENSES[number];
export const SENSE_PRECISIONS=["precise","imprecise","vague"] as const;
export type SensePrecision=typeof SENSE_PRECISIONS[number];
export type SpecialSense={kind:SpecialSenseKind;precision:SensePrecision;range:number;unit:LightUnit;conditionInstanceId?:string;name?:string};
export const MAX_SPECIAL_SENSES=8;
export function specialKinds(system:VisionSystem):readonly SpecialSenseKind[]{
 return system==="DND5E"?["seeInvisible","truesight","blindsight","tremorsense","custom"]:system==="PF2E"?["seeInvisible","truesight","echolocation","tremorsense","scent","hearing","custom"]:SPECIAL_SENSES;
}
export function defaultSpecialSense(kind:SpecialSenseKind):SpecialSense{
 return {kind,precision:kind==="scent"?"vague":kind==="tremorsense"||kind==="hearing"?"imprecise":"precise",range:30,unit:"feet",...(kind==="custom"?{name:""}:{})};
}
export function parseSpecialSenses(raw:unknown,system:VisionSystem):SpecialSense[]|null{
 if(!Array.isArray(raw)||raw.length>MAX_SPECIAL_SENSES)return null;
 const result:SpecialSense[]=[];
 for(const item of raw){
  if(!item||typeof item!=="object"||Array.isArray(item))return null;
  const x=item as Record<string,unknown>;
  if(!specialKinds(system).includes(x.kind as SpecialSenseKind)||!SENSE_PRECISIONS.includes(x.precision as SensePrecision)||typeof x.range!=="number"||!Number.isFinite(x.range)||x.range<=0||x.range>5000||typeof x.unit!=="string"||!["feet","meters","grid"].includes(x.unit))return null;
  if(x.conditionInstanceId!==undefined&&(typeof x.conditionInstanceId!=="string"||!x.conditionInstanceId.trim()||x.conditionInstanceId.length>128))return null;
  if(x.kind==="custom"&&(typeof x.name!=="string"||!x.name.trim()||x.name.length>60)||x.kind!=="custom"&&x.name!==undefined)return null;
  const value:SpecialSense={kind:x.kind as SpecialSenseKind,precision:x.precision as SensePrecision,range:Math.round(x.range*100)/100,unit:x.unit as LightUnit,...(typeof x.conditionInstanceId==="string"?{conditionInstanceId:x.conditionInstanceId}:{}),...(typeof x.name==="string"?{name:x.name.trim()}:{})};
  if(value.range<=0||result.some(s=>s.kind===value.kind))return null;
  result.push(value);
 }
 return result;
}
export type SpecialSenseStatus="inactive"|"disabled"|"outOfRange"|"unknownRange"|"blocked"|"unknownPath"|"inRange";
export type SpecialSenseAssessment={kind:SpecialSenseKind;name?:string;precision:SensePrecision;status:SpecialSenseStatus;range:number;unit:LightUnit};
export function assessSpecialSenses(senses:readonly SpecialSense[],input:{conditions:readonly VisionConditionRef[];blinded:boolean;distance:number;grid:RangeGridInfo;blocked:boolean|null;field:string;visualLimit:boolean}):SpecialSenseAssessment[]{
 const conditions=input.conditions,has=(id:string)=>conditions.some(c=>c.conditionId===id);
 return senses.map(s=>{
  const visual=s.kind==="seeInvisible"||s.kind==="truesight",hearing=s.kind==="echolocation"||s.kind==="hearing";
  const pixels=unitToPixels(s.range,s.unit,input.grid);
  let status:SpecialSenseStatus="inRange";
  if(s.conditionInstanceId&&!conditions.some(c=>c.id===s.conditionInstanceId))status="inactive";
  else if(has("unconscious")||has("petrified")||visual&&input.blinded||hearing&&has("deafened"))status="disabled";
  else if(pixels===undefined||!Number.isFinite(pixels)||!Number.isFinite(input.distance))status="unknownRange";
  else if(input.distance>pixels+1e-8||visual&&(input.visualLimit||input.field==="outsideAngle"||input.field==="outsideRange"))status="outOfRange";
  else if(visual||s.kind==="blindsight"||s.kind==="echolocation"){
   if(input.blocked===true)status="blocked";
   else if(input.blocked===null||visual&&input.field==="unknown")status="unknownPath";
  }
  return {kind:s.kind,precision:s.precision,range:s.range,unit:s.unit,status,...(s.name?{name:s.name}:{})};
 });
}
export function publicSpecialSenses(senses:readonly SpecialSense[],authorized:readonly VisionConditionRef[]){
 return senses.filter(s=>!s.conditionInstanceId||authorized.some(c=>c.id===s.conditionInstanceId)).map(({conditionInstanceId:_,...s})=>s);
}
