import {lightVisionEligible,type LightScene} from "./lightModel.ts";
import {planNativeEmitters} from "./nativeEmitterModel.ts";
import {sightDistance,type SightLimit} from "./perceptionWeatherModel.ts";
import type {NativePlayerPlan} from "./nativePlayerVisionModel.ts";
import type {RangeGridInfo} from "../range/rangeTypes.ts";
export function planLightVision(scene:LightScene,grid:RangeGridInfo,gm:boolean,allowed:boolean,budget:number,limit?:SightLimit):NativePlayerPlan[]{
 if(!allowed||budget<=0)return [];
 const selected=scene.lights.filter(l=>lightVisionEligible(l)&&(l.vision==="all"||gm&&l.vision==="gm"));
 return planNativeEmitters({v:1,lights:selected},[],grid).slice(0,budget).flatMap(p=>{
  const radius=Math.min(p.radius,sightDistance(limit,grid.dpi)??Infinity);
  if(!Number.isFinite(radius)||radius<=0)return [];
  return [{tokenId:"light:"+p.id,position:p.position,rotation:p.rotation,radius,angle:p.angle,zIndex:p.zIndex,lightType:"PRIMARY" as const,render:"color" as const,fixed:true as const,signature:JSON.stringify(["light-vision",p.signature,radius])}];
 });
}
