import {movingProjection} from "./lightBeamMotion.ts";
import {planMovingLightVision,MAX_MOVING_VISION_LIGHTS} from "./nativeMovingLightVision.ts";
import {planExtendedLightVision} from "./nativeExtendedLightVision.ts";
import {extendedLightVision,lightVisionEligible,type LightScene,type LightWall} from "./lightModel.ts";
import {planNativeEmitters,type EmitterCarrier} from "./nativeEmitterModel.ts";
import {sightDistance,type SightLimit} from "./perceptionWeatherModel.ts";
import type {NativePlayerPlan} from "./nativePlayerVisionModel.ts";
import type {RangeGridInfo} from "../range/rangeTypes.ts";
export type LightVisionCarrier=EmitterCarrier&{playerId?:string;hidden?:boolean};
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
  const signature=JSON.stringify(["light-vision",p.signature,radius]);
  return [{tokenId:p.tokenId??"light:"+p.id,position:p.position,rotation:p.rotation,radius,angle:p.angle,zIndex:p.zIndex,lightType:"PRIMARY" as const,render:"color" as const,...(p.tokenId?{}:{fixed:true as const}),signature}];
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
