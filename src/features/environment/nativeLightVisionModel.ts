import {lightVisionEligible,type LightScene} from "./lightModel.ts";
import {planNativeEmitters,type EmitterCarrier} from "./nativeEmitterModel.ts";
import {sightDistance,type SightLimit} from "./perceptionWeatherModel.ts";
import type {NativePlayerPlan} from "./nativePlayerVisionModel.ts";
import type {RangeGridInfo} from "../range/rangeTypes.ts";
export type LightVisionCarrier=EmitterCarrier&{playerId?:string;hidden?:boolean};
export function planLightVision(scene:LightScene,grid:RangeGridInfo,gm:boolean,allowed:boolean,budget:number,limit?:SightLimit,carriers:readonly LightVisionCarrier[]=[],viewerId?:string):NativePlayerPlan[]{
 if(!allowed||!Number.isInteger(budget)||budget<=0)return [];
 const visible=carriers.filter(c=>c.visible&&!c.hidden),byId=new Map(visible.map(c=>[c.id,c]));
 const selected=scene.lights.filter(l=>{
  if(!lightVisionEligible(l)||!l.vision)return false;
  const carrier=l.anchor.kind==="token"?byId.get(l.anchor.itemId):undefined;
  if(l.anchor.kind==="token"&&!carrier)return false;
  return gm||l.vision==="all"||l.vision==="owner"&&!!viewerId&&carrier?.playerId===viewerId;
 });
 return planNativeEmitters({v:1,lights:selected},visible,grid).slice(0,budget).flatMap(p=>{
  const radius=Math.min(p.radius,sightDistance(limit,grid.dpi)??Infinity);
  if(!Number.isFinite(radius)||radius<=0)return [];
  // Attached native sources follow the carrier through the SDK; no repeated
  // shared writes and no independent interpolation across walls.
  const signature=JSON.stringify(["light-vision",p.signature,radius]);
  return [{tokenId:p.tokenId??"light:"+p.id,position:p.position,rotation:p.rotation,radius,angle:p.angle,zIndex:p.zIndex,lightType:"PRIMARY" as const,render:"color" as const,...(p.tokenId?{}:{fixed:true as const}),signature}];
 });
}
