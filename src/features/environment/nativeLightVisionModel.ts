import {beamInnerAngle} from "./nativeBeamEdges.ts";
import {movingProjection} from "./lightBeamMotion.ts";
import {planMovingLightVision,MAX_MOVING_VISION_LIGHTS} from "./nativeMovingLightVision.ts";
import {planExtendedLightVision} from "./nativeExtendedLightVision.ts";
import {extendedLightVision,lightVisionEligible,type LightScene,type LightWall} from "./lightModel.ts";
import type {LightLevel} from "./environmentModel.ts";
import {planNativeEmitters,type EmitterCarrier,type NativeEmitterPlan} from "./nativeEmitterModel.ts";
import {sightDistance,type SightLimit} from "./perceptionWeatherModel.ts";
import type {NativePlayerPlan} from "./nativePlayerVisionModel.ts";
import type {RangeGridInfo} from "../range/rangeTypes.ts";
export type LightVisionCarrier=EmitterCarrier&{playerId?:string;hidden?:boolean};
// Mechanical illumination does not require the carrier to have a vision profile or player assignment.
// Hidden or invisible carriers must not contribute new mechanical sources.
export function mechanicalEmitterCarriers(carriers:readonly LightVisionCarrier[]):EmitterCarrier[]{
 return carriers.filter(c=>c.visible&&!c.hidden).map(c=>({id:c.id,position:c.position,rotation:c.rotation,visible:true,elevation:c.elevation}));
}
export function planLightVision(scene:LightScene,grid:RangeGridInfo,gm:boolean,allowed:boolean,budget:number,limit?:SightLimit,carriers:readonly LightVisionCarrier[]=[],viewerId?:string,walls:readonly LightWall[]|null=null,motion?:{seconds:number;frozen:boolean}):NativePlayerPlan[]{
 if(!allowed||!Number.isInteger(budget)||budget<=0)return [];
 const visible=carriers.filter(c=>c.visible&&!c.hidden),byId=new Map(visible.map(c=>[c.id,c]));
 const selected=scene.lights.filter(l=>{
  if(!lightVisionEligible(l)||!l.vision)return false;
  const carrier=l.anchor.kind==="token"?byId.get(l.anchor.itemId):undefined;
  if(l.anchor.kind==="token"&&!carrier)return false;
  return gm||l.vision==="all"||l.vision==="owner"&&!!viewerId&&carrier?.playerId===viewerId;
 });
 const standard=planNativeEmitters({v:1,lights:selected.filter(l=>!extendedLightVision(l)&&!movingProjection(l.projection)).map(l=>({...l,decorative:undefined}))},visible,grid).slice(0,budget).flatMap<NativePlayerPlan>(p=>{
  const radius=Math.min(p.radius,sightDistance(limit,grid.dpi)??Infinity);
  if(!Number.isFinite(radius)||radius<=0)return [];
  // Attached native sources follow the carrier through the SDK; no repeated
  // shared writes and no independent interpolation across walls.
  const original=selected.find(l=>l.id===p.id);
  const innerAngle=original?.shape==="cone"&&original.projection!=="wall"?beamInnerAngle(p.angle):p.angle;
  const signature=JSON.stringify(["light-vision",p.signature,radius,innerAngle]);
  return [{tokenId:p.tokenId??"light:"+p.id,position:p.position,rotation:p.rotation,radius,angle:p.angle,innerAngle,zIndex:p.zIndex,lightType:"PRIMARY" as const,render:"color" as const,...(p.tokenId?{}:{fixed:true as const}),signature}];
 });
 const result=[...standard];
 for(const source of selected.filter(extendedLightVision)){
  if(result.length>=budget)break;
  result.push(...planExtendedLightVision(source,grid,walls,budget-result.length,sightDistance(limit,grid.dpi)??Infinity));
 }
 if(motion)for(const source of selected.filter(l=>movingProjection(l.projection)).slice(0,MAX_MOVING_VISION_LIGHTS)){
  if(result.length>=budget)break;
  result.push(...planMovingLightVision(source,grid,walls,budget-result.length,motion.seconds,motion.frozen,sightDistance(limit,grid.dpi)??Infinity));
 }
 return result;
}

// Local diagnostic only: a configured scope is not proof of actual fog coverage.
export function directVisionSourceId(signature:string):string|null{
 try{const a=JSON.parse(signature);if(!Array.isArray(a))return null;
  if((a[0]==="extended-light-vision"||a[0]==="moving-light-vision")&&typeof a[1]==="string")return a[1];
  if(a[0]==="light-vision"&&typeof a[1]==="string"){const p=JSON.parse(a[1]);return Array.isArray(p)&&typeof p[0]==="string"?p[0]:null;}
 }catch{/* malformed local signature */}
 return null;
}
export function directVisionCounts(plans:readonly NativePlayerPlan[]){
 const counts:Record<string,number>=Object.create(null);
 for(const p of plans){const id=directVisionSourceId(p.signature);if(id)counts[id]=(counts[id]??0)+1;}
 return counts;
}

// Explicit fog vision is not mechanical illumination. In uniformly bright
// ambient light, an ordinary lamp cannot make the rule visibility darker
// or introduce a mixed dark/light region. Keep the existing safety gate
// for dim/dark or rule zones, where this is not guaranteed.
export function nativeMechanicalLightConflict(scene:LightScene,ambient:LightLevel|null,nativeLighting:boolean,zoned:boolean){
 return !nativeLighting&&(ambient!=="bright"||zoned)&&scene.lights.some(l=>l.enabled&&l.intensity>0&&!l.decorative);
}
export function directLightVisionAllowed(ambient:LightLevel|null,zoned:boolean,magicalDarkness:boolean){
 return ambient!==null&&!zoned&&!magicalDarkness;
}
// Secondary lights cannot add needed illumination in uniform bright
// ambient light. Avoid the extra fog pass and duplicate primary/secondary
// sources; keep the existing dim-light behavior for other emitters.
export function daylightSecondaryEmitters(emitters:readonly NativeEmitterPlan[],direct:readonly NativePlayerPlan[],ambient:LightLevel|null,zoned:boolean,limited:boolean,hasPlans:boolean):NativeEmitterPlan[]{
 if(!hasPlans||ambient!=="dim"||zoned||limited)return [];
 const ids=new Set(direct.map(p=>directVisionSourceId(p.signature)).filter(Boolean));
 return emitters.filter(p=>!ids.has(p.id));
}
// When daylight enables more token observers than at night, do not let
// them consume every slot needed for explicitly authorized light vision.
// Reserve at most eight actual, validated light plans, leaving at least
// one token slot, and only in uniform bright light.
export function daylightTokenBudget(budget:number,directCount:number,ambient:LightLevel|null,zoned:boolean){
 return ambient==="bright"&&!zoned?Math.max(1,budget-Math.min(8,Math.max(0,directCount),Math.max(0,budget-1))):budget;
}
