import {evaluateVision,type VisionSystem,type VisionSense,type LightLevel,type VisionResult} from "./environmentModel.ts";
import {deriveSolar,type SolarScene} from "./solarModel.ts";
import {containsZone,magicalDarknessAt,magicalDarknessAlong,type ZoneScene} from "./zoneModel.ts";
import {artificialLightAt,combineLight,rayBlocked,type LightFrame,type LightPoint,type LightWall,type LightUnit} from "./lightModel.ts";
import {unitToPixels} from "../range/services/rangeUnits.ts";
import {effectiveVisionProfile,visualConditions,applyVisualConditions,type VisionConditionRef} from "./visionConditionModel.ts";
import type {RangeGridInfo} from "../range/rangeTypes";
export const VISION_AMBIENT_KEY="fr.quentin.tactical-gm-suite/environment/rulesAmbient";
export const visionProfileKey=(system:VisionSystem)=>"fr.quentin.tactical-gm-suite/environment/vision/"+system;
export type TemporaryVision={sense:VisionSense;range:number;unit:LightUnit;conditionInstanceId?:string};
export type VisionProfile={v:1;sense:VisionSense;range:number;unit:LightUnit;blinded:boolean;temporary?:TemporaryVision};
export type RulesAmbient="auto"|LightLevel;
export const sensesFor=(system:VisionSystem):VisionSense[]=>system==="PF2E"?["normal","lowLight","darkvision","greaterDarkvision"]:system==="DND5E"?["normal","darkvision"]:["normal"];
export const defaultVision=():VisionProfile=>({v:1,sense:"normal",range:60,unit:"feet",blinded:false});
export function parseVision(value:unknown,system:VisionSystem):VisionProfile|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const x=value as Record<string,unknown>;
 if(x.v!==1||typeof x.sense!=="string"||!sensesFor(system).includes(x.sense as VisionSense)||typeof x.range!=="number"||!Number.isFinite(x.range)||x.range<0||x.range>5000||typeof x.unit!=="string"||!["grid","feet","meters"].includes(x.unit)||typeof x.blinded!=="boolean")return null;
 const profile:VisionProfile={v:1,sense:x.sense as VisionSense,range:Math.round(x.range*100)/100,unit:x.unit as LightUnit,blinded:x.blinded};
 if(x.temporary!==undefined){
  if(!x.temporary||typeof x.temporary!=="object"||Array.isArray(x.temporary))return null;
  const a=x.temporary as Record<string,unknown>;
  if(typeof a.sense!=="string"||!sensesFor(system).includes(a.sense as VisionSense)||typeof a.range!=="number"||!Number.isFinite(a.range)||a.range<0||a.range>5000||typeof a.unit!=="string"||!["grid","feet","meters"].includes(a.unit)||a.conditionInstanceId!==undefined&&(typeof a.conditionInstanceId!=="string"||!a.conditionInstanceId.trim()||a.conditionInstanceId.length>128))return null;
  profile.temporary={sense:a.sense as VisionSense,range:Math.round(a.range*100)/100,unit:a.unit as LightUnit,...(typeof a.conditionInstanceId==="string"?{conditionInstanceId:a.conditionInstanceId}:{})};
 }
 return profile;
}
export function readVision(meta:Record<string,unknown>,system:VisionSystem){return parseVision(meta[visionProfileKey(system)],system)??defaultVision();}
export function parseAmbient(value:unknown):RulesAmbient{return value==="bright"||value==="dim"||value==="dark"?value:"auto";}
export function rulesAmbientAt(mode:RulesAmbient,solar:SolarScene,zones:ZoneScene,target:LightPoint):LightLevel|null{
 for(let i=zones.zones.length-1;i>=0;i--){
  const z=zones.zones[i];
  if(z.enabled&&z.ruleLight&&z.ruleLight!=="inherit"&&containsZone(z,target))return z.ruleLight;
 }
 if(mode!=="auto")return mode;
 const grade=solar.mode==="manual"?deriveSolar(solar):solar.mode==="auto"?solar.grade:undefined;
 if(!grade)return null;
 return grade.phase==="day"?"bright":grade.phase==="dawn"||grade.phase==="dusk"?"dim":"dark";
}
export type VisionDiagnosis={distance:number;ambient:LightLevel|null;artificial:LightLevel;effective:LightLevel|null;blocked:boolean|null;result:VisionResult|null;skipped:number;rangeUnknown:boolean;darkness:"none"|"zone"|"path"|"manual"|"exception"};
export function diagnoseVision(input:{system:VisionSystem;profile:VisionProfile;observer:LightPoint;target:LightPoint;grid:RangeGridInfo;solar:SolarScene;zones:ZoneScene;ambient:RulesAmbient;lights:LightFrame;walls:LightWall[]|null;magicalDarkness:boolean;ignoreZoneDarkness?:boolean;observerConditions?:VisionConditionRef[];targetConditions?:VisionConditionRef[];seeInvisible?:boolean;applyConcealment?:boolean}):VisionDiagnosis{
 const {system,observer,target,grid,solar,zones,ambient:mode,lights,walls}=input;
 const source=effectiveVisionProfile(input.profile,input.observerConditions??[],system),profile=source.effective;
 const targetState=visualConditions(system,input.targetConditions??[]);
 const distance=Math.hypot(target.x-observer.x,target.y-observer.y);
 if(![observer.x,observer.y,target.x,target.y,distance].every(Number.isFinite))return {distance:NaN,ambient:null,artificial:"dark",effective:null,blocked:null,result:null,skipped:lights.skipped,rangeUnknown:false,darkness:"none"};
 const targetDark=magicalDarknessAt(zones,target);
 const crossed=targetDark||magicalDarknessAlong(zones,observer,target);
 const darkness=input.magicalDarkness?"manual":crossed&&input.ignoreZoneDarkness?"exception":targetDark?"zone":crossed?"path":"none";
 const magicalDarkness=darkness==="manual"||darkness==="zone";
 const pathBlocked=darkness==="path"&&!(system==="PF2E"&&profile.sense==="greaterDarkvision");
 const skipped=lights.skippedRules??lights.skipped;
 const ambient=rulesAmbientAt(mode,solar,zones,target),artificial=artificialLightAt(lights.sources,target);
 const knownBright=ambient==="bright"||artificial==="bright";
 const effective=magicalDarkness?"dark":knownBright?"bright":ambient===null||skipped>0?null:combineLight(ambient,artificial);
 const blocked=walls===null?null:walls.some(w=>rayBlocked(observer,target,w));
 const ranged=system==="DND5E"&&profile.sense==="darkvision";
 const range=ranged?unitToPixels(profile.range,profile.unit,grid):0;
 const rangeUnknown=!magicalDarkness&&!pathBlocked&&ranged&&range===undefined&&effective!=="bright";
 let result:VisionResult|null=null;
 if(profile.blinded||blocked===true||pathBlocked)result={visibility:"blocked",render:"uncolored"};
 else if(Number.isFinite(distance)&&blocked!==null&&(magicalDarkness||effective!==null&&!rangeUnknown))result=evaluateVision({system,sense:profile.sense,light:effective??"dark",distance,range:range??0,blocked,blinded:profile.blinded,magicalDarkness});
 result=applyVisualConditions(result,system,source.state,targetState,{seeInvisible:input.seeInvisible,applyConcealment:input.applyConcealment});
 return {distance,ambient,artificial,effective,blocked,result,skipped,rangeUnknown,darkness};
}

// Bounded GM-only diagnostic batch. It deliberately does not infer a player's fog.
export const VISION_OVERVIEW_LIMIT=24;
export type VisionOverviewTarget={id:string;position:LightPoint;visible:boolean;conditions?:VisionConditionRef[]};
export function diagnoseVisionOverview(input:Omit<Parameters<typeof diagnoseVision>[0],"target"|"targetConditions"|"seeInvisible"|"applyConcealment"|"ignoreZoneDarkness">,observerId:string,targets:readonly VisionOverviewTarget[]){
 const candidates=targets.filter(t=>t.id!==observerId&&t.visible===true&&Number.isFinite(t.position.x)&&Number.isFinite(t.position.y));
 const nearest=candidates.map(t=>({t,d:Math.hypot(t.position.x-input.observer.x,t.position.y-input.observer.y)})).sort((a,b)=>a.d-b.d||a.t.id.localeCompare(b.t.id));
 return {total:candidates.length,rows:nearest.slice(0,VISION_OVERVIEW_LIMIT).map(({t})=>({id:t.id,diagnosis:diagnoseVision({...input,target:t.position,targetConditions:t.conditions})}))};
}
