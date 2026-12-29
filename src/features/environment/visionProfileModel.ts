import {parseSpecialSenses,assessSpecialSenses,type SpecialSense,type SpecialSenseAssessment} from "./specialSenseModel.ts";
import {sightDistance,applySceneObscurement,weatherObscurersAt,type SightLimit} from "./perceptionWeatherModel.ts";
import type {WeatherScene,WeatherKind} from "./weatherSceneModel.ts";
import {validVisionElevation,elevationOf,wallsAtElevation} from "./architectureElevationModel.ts";
import {evaluateVision,type VisionSystem,type VisionSense,type LightLevel,type VisionResult} from "./environmentModel.ts";
import {solarRulesLight,type SolarScene} from "./solarModel.ts";
import {containsZone,magicalDarknessAt,magicalDarknessAlong,type ZoneScene} from "./zoneModel.ts";
import {artificialLightAt,combineLight,rayBlocked,type LightFrame,type LightPoint,type LightWall,type LightUnit} from "./lightModel.ts";
import {unitToPixels} from "../range/services/rangeUnits.ts";
import {effectiveVisionProfile,visualConditions,applyVisualConditions,type VisionConditionRef} from "./visionConditionModel.ts";
import type {RangeGridInfo} from "../range/rangeTypes";
export const VISION_AMBIENT_KEY="fr.quentin.tactical-gm-suite/environment/rulesAmbient";
export const visionProfileKey=(system:VisionSystem)=>"fr.quentin.tactical-gm-suite/environment/vision/"+system;
export type TemporaryVision={sense:VisionSense;range:number;unit:LightUnit;conditionInstanceId?:string};
export type VisionField={angle:number;offset:number;limit?:{value:number;unit:LightUnit;bright?:number}};
export type VisionProfile={v:1;sense:VisionSense;range:number;unit:LightUnit;blinded:boolean;enabled?:boolean;elevation?:number;shareGroup?:number;field?:VisionField;temporary?:TemporaryVision;specialSenses?:SpecialSense[]};
export type RulesAmbient="auto"|LightLevel;
export const sensesFor=(system:VisionSystem):VisionSense[]=>system==="PF2E"?["normal","lowLight","darkvision","greaterDarkvision"]:system==="DND5E"?["normal","darkvision"]:["normal"];
export const defaultVision=():VisionProfile=>({v:1,sense:"normal",range:60,unit:"feet",blinded:false});
// Existing profiles stay enabled unless explicitly disabled.
export const visionEnabled=(profile:VisionProfile)=>profile.enabled!==false;
export const newRegisteredVision=():VisionProfile=>({...defaultVision(),field:{angle:360,offset:0,limit:{value:12,unit:"grid"}}});
export function parseVision(value:unknown,system:VisionSystem):VisionProfile|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const x=value as Record<string,unknown>;
 if(x.v!==1||typeof x.sense!=="string"||!sensesFor(system).includes(x.sense as VisionSense)||typeof x.range!=="number"||!Number.isFinite(x.range)||x.range<0||x.range>5000||typeof x.unit!=="string"||!["grid","feet","meters"].includes(x.unit)||typeof x.blinded!=="boolean")return null;
 const profile:VisionProfile={v:1,sense:x.sense as VisionSense,range:Math.round(x.range*100)/100,unit:x.unit as LightUnit,blinded:x.blinded};
 if(x.enabled!==undefined&&typeof x.enabled!=="boolean")return null;
 if(x.enabled===false)profile.enabled=false;
 if(x.elevation!==undefined&&!validVisionElevation(x.elevation))return null;
 if(validVisionElevation(x.elevation)&&x.elevation>0)profile.elevation=x.elevation;
 if(x.shareGroup!==undefined){if(typeof x.shareGroup!=="number"||!Number.isInteger(x.shareGroup)||x.shareGroup<1||x.shareGroup>8)return null;profile.shareGroup=x.shareGroup;}
 if(x.field!==undefined){
  if(!x.field||typeof x.field!=="object"||Array.isArray(x.field))return null;
  const f=x.field as Record<string,unknown>;
  if(typeof f.angle!=="number"||!Number.isFinite(f.angle)||f.angle<5||f.angle>360||typeof f.offset!=="number"||!Number.isFinite(f.offset)||f.offset<0||f.offset>360)return null;
  const field:VisionField={angle:Math.round(f.angle*10)/10,offset:(Math.round(f.offset*10)/10)%360};
  if(f.limit!==undefined){
   if(!f.limit||typeof f.limit!=="object"||Array.isArray(f.limit))return null;
   const l=f.limit as Record<string,unknown>;
   if(typeof l.value!=="number"||!Number.isFinite(l.value)||l.value<0||l.value>5000||typeof l.unit!=="string"||!["grid","feet","meters"].includes(l.unit))return null;
   if(l.bright!==undefined&&(typeof l.bright!=="number"||!Number.isFinite(l.bright)||l.bright<0||l.bright>l.value))return null;
   field.limit={value:Math.round(l.value*100)/100,unit:l.unit as LightUnit,...(typeof l.bright==="number"?{bright:Math.round(l.bright*100)/100}:{})};
  }
  profile.field=field;
 }
 if(x.temporary!==undefined){
  if(!x.temporary||typeof x.temporary!=="object"||Array.isArray(x.temporary))return null;
  const a=x.temporary as Record<string,unknown>;
  if(typeof a.sense!=="string"||!sensesFor(system).includes(a.sense as VisionSense)||typeof a.range!=="number"||!Number.isFinite(a.range)||a.range<0||a.range>5000||typeof a.unit!=="string"||!["grid","feet","meters"].includes(a.unit)||a.conditionInstanceId!==undefined&&(typeof a.conditionInstanceId!=="string"||!a.conditionInstanceId.trim()||a.conditionInstanceId.length>128))return null;
  profile.temporary={sense:a.sense as VisionSense,range:Math.round(a.range*100)/100,unit:a.unit as LightUnit,...(typeof a.conditionInstanceId==="string"?{conditionInstanceId:a.conditionInstanceId}:{})};
 }
 if(x.specialSenses!==undefined){const senses=parseSpecialSenses(x.specialSenses,system);if(!senses)return null;if(senses.length)profile.specialSenses=senses;}
 return profile;
}
export function readVision(meta:Record<string,unknown>,system:VisionSystem){return parseVision(meta[visionProfileKey(system)],system)??defaultVision();}
export function hasActiveVision(meta:Record<string,unknown>,system:VisionSystem){const p=parseVision(meta[visionProfileKey(system)],system);return !!p&&visionEnabled(p);}
export function parseAmbient(value:unknown):RulesAmbient{return value==="bright"||value==="dim"||value==="dark"?value:"auto";}
export function uniformRulesAmbient(mode:RulesAmbient,solar:SolarScene):LightLevel|null{
 return mode==="auto"?solarRulesLight(solar):mode;
}
export function rulesAmbientAt(mode:RulesAmbient,solar:SolarScene,zones:ZoneScene,target:LightPoint):LightLevel|null{
 for(let i=zones.zones.length-1;i>=0;i--){
  const z=zones.zones[i];
  if(z.enabled&&z.ruleLight&&z.ruleLight!=="inherit"&&containsZone(z,target))return z.ruleLight;
 }
 return uniformRulesAmbient(mode,solar);
}
export type VisionFieldStatus="open"|"outsideRange"|"outsideAngle"|"unknown";
export function visionFieldAt(field:VisionField|undefined,observer:LightPoint,target:LightPoint,rotation:number|undefined,grid:RangeGridInfo):VisionFieldStatus{
 const dx=target.x-observer.x,dy=target.y-observer.y,distance=Math.hypot(dx,dy);
 if(!Number.isFinite(distance))return "unknown";
 if(!field||distance===0)return "open";
 let unknown=false;
 if(field.limit){
  const limit=unitToPixels(field.limit.value,field.limit.unit,grid);
  if(limit===undefined||!Number.isFinite(limit))unknown=true;
  else if(distance>limit+1e-8)return "outsideRange";
 }
 if(field.angle<360){
  if(rotation===undefined||!Number.isFinite(rotation))unknown=true;
  else{
   const radians=((rotation+field.offset)%360)*Math.PI/180;
   const dot=(dx*Math.sin(radians)-dy*Math.cos(radians))/distance;
   if(dot<Math.cos(field.angle*Math.PI/360)-1e-10)return "outsideAngle";
  }
 }
 return unknown?"unknown":"open";
}
export type VisionDiagnosis={distance:number;ambient:LightLevel|null;artificial:LightLevel;effective:LightLevel|null;blocked:boolean|null;result:VisionResult|null;skipped:number;rangeUnknown:boolean;field:VisionFieldStatus;weather?:WeatherKind[];specialSenses?:SpecialSenseAssessment[];sightLimited?:true;sceneConcealment?:true;darkness:"none"|"zone"|"path"|"manual"|"exception"};
export function diagnoseVision(input:{system:VisionSystem;profile:VisionProfile;observer:LightPoint;observerRotation?:number;target:LightPoint;grid:RangeGridInfo;solar:SolarScene;zones:ZoneScene;ambient:RulesAmbient;lights:LightFrame;walls:LightWall[]|null;magicalDarkness:boolean;ignoreZoneDarkness?:boolean;observerConditions?:VisionConditionRef[];targetConditions?:VisionConditionRef[];seeInvisible?:boolean;applyConcealment?:boolean;sightLimit?:SightLimit;sceneConcealment?:boolean;weather?:WeatherScene}):VisionDiagnosis{
 const {system,observer,target,grid,solar,zones,ambient:mode,lights,walls}=input;
 const source=effectiveVisionProfile(input.profile,input.observerConditions??[],system),profile=source.effective;
 const targetState=visualConditions(system,input.targetConditions??[]);
 const distance=Math.hypot(target.x-observer.x,target.y-observer.y);
 if(![observer.x,observer.y,target.x,target.y,distance].every(Number.isFinite))return {distance:NaN,ambient:null,artificial:"dark",effective:null,blocked:null,result:null,skipped:lights.skipped,rangeUnknown:false,field:"unknown",darkness:"none"};
 const cap=sightDistance(input.sightLimit,grid.dpi),sightLimited=cap!==null&&distance>cap+1e-8;
 const field=sightLimited?"outsideRange":visionFieldAt(profile.field,observer,target,input.observerRotation,grid);
 const targetDark=magicalDarknessAt(zones,target);
 const crossed=targetDark||magicalDarknessAlong(zones,observer,target);
 const darkness=input.magicalDarkness?"manual":crossed&&input.ignoreZoneDarkness?"exception":targetDark?"zone":crossed?"path":"none";
 const magicalDarkness=darkness==="manual"||darkness==="zone";
 const pathBlocked=darkness==="path"&&!(system==="PF2E"&&profile.sense==="greaterDarkvision");
 const skipped=lights.skippedRules??lights.skipped;
 const ambient=rulesAmbientAt(mode,solar,zones,target),artificial=artificialLightAt(lights.sources,target);
 const knownBright=ambient==="bright"||artificial==="bright";
 const effective=magicalDarkness?"dark":knownBright?"bright":ambient===null||skipped>0?null:combineLight(ambient,artificial);
 const observerWalls=wallsAtElevation(walls,elevationOf(profile));
 const blocked=observerWalls===null?null:observerWalls.some(w=>rayBlocked(observer,target,w));
 const ranged=system==="DND5E"&&profile.sense==="darkvision";
 const range=ranged?unitToPixels(profile.range,profile.unit,grid):0;
 const rangeUnknown=!magicalDarkness&&!pathBlocked&&ranged&&range===undefined&&effective!=="bright";
 let result:VisionResult|null=null;
 if(!visionEnabled(profile)||profile.blinded||blocked===true||pathBlocked||field==="outsideAngle"||field==="outsideRange")result={visibility:"blocked",render:"uncolored"};
 else if(field==="open"&&Number.isFinite(distance)&&blocked!==null&&(magicalDarkness||effective!==null&&!rangeUnknown))result=evaluateVision({system,sense:profile.sense,light:effective??"dark",distance,range:range??0,blocked,blinded:profile.blinded,magicalDarkness});
 result=applyVisualConditions(result,system,source.state,targetState,{seeInvisible:input.seeInvisible,applyConcealment:input.applyConcealment});
 result=applySceneObscurement(result,system,input.sceneConcealment===true);
 const specialSenses=assessSpecialSenses(visionEnabled(profile)?profile.specialSenses??[]:[],{conditions:input.observerConditions??[],blinded:profile.blinded,distance,grid,blocked,field,visualLimit:sightLimited});
 const weather=input.weather?[...new Set([...weatherObscurersAt(input.weather,zones,observer),...weatherObscurersAt(input.weather,zones,target)])]:[];
 return {distance,ambient,artificial,effective,blocked,result,skipped,rangeUnknown,field,darkness,...(specialSenses.length?{specialSenses}:{}),...(weather.length?{weather}:{}),...(sightLimited?{sightLimited:true as const}:{}),...(input.sceneConcealment?{sceneConcealment:true as const}:{})};
}

// Bounded GM-only diagnostic batch. It deliberately does not infer a player's fog.
export const VISION_OVERVIEW_LIMIT=24;
export type VisionOverviewTarget={id:string;position:LightPoint;visible:boolean;conditions?:VisionConditionRef[]};
export function diagnoseVisionOverview(input:Omit<Parameters<typeof diagnoseVision>[0],"target"|"targetConditions"|"seeInvisible"|"applyConcealment"|"ignoreZoneDarkness">,observerId:string,targets:readonly VisionOverviewTarget[]){
 const candidates=targets.filter(t=>t.id!==observerId&&t.visible===true&&Number.isFinite(t.position.x)&&Number.isFinite(t.position.y));
 const nearest=candidates.map(t=>({t,d:Math.hypot(t.position.x-input.observer.x,t.position.y-input.observer.y)})).sort((a,b)=>a.d-b.d||a.t.id.localeCompare(b.t.id));
 return {total:candidates.length,rows:nearest.slice(0,VISION_OVERVIEW_LIMIT).map(({t})=>({id:t.id,diagnosis:diagnoseVision({...input,target:t.position,targetConditions:t.conditions})}))};
}
