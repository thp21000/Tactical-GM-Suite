import {nativeVisionEdges,NATIVE_VISION_RANGE_MAX} from "./nativeBeamEdges.ts";
import {reconcileIndexed} from "./nativeReconcileIndex.ts";
import type {LightScene,LightPoint} from "./lightModel.ts";
import type {RangeGridInfo} from "../range/rangeTypes";
import {unitToPixels,validDpi} from "../range/services/rangeUnits.ts";
import {elevationOf} from "./architectureElevationModel.ts";
import {nativeEmitterOwned,NATIVE_EMITTER_OWNER} from "./nativePlayerOwnership.ts";
export const NATIVE_EMITTER_LIMIT=12,NATIVE_EMITTER_CELLS=12;
export type EmitterCarrier={id:string;position:LightPoint;rotation:number;visible:boolean;elevation?:number};
export type NativeEmitterPlan={id:string;tokenId?:string;position:LightPoint;rotation:number;angle:number;radius:number;bright:number;zIndex:number;signature:string;innerAngle?:number;falloff?:number};
export type NativeEmitterItem={id:string;type:string;layer?:string;metadata:Record<string,unknown>;position?:LightPoint;rotation?:number;visible?:boolean;attachedTo?:string;attenuationRadius?:number;sourceRadius?:number;innerAngle?:number;outerAngle?:number;falloff?:number;lightType?:string;zIndex?:number;disableAutoZIndex?:boolean;disableAttachmentBehavior?:string[]};
// Native lights use the configured outer radius up to the world-space safety
// cap. Feather only their outer edges; sourceRadius stays zero so walls remain hard.
export function planNativeEmitters(state:LightScene,carriers:readonly EmitterCarrier[],grid:RangeGridInfo):NativeEmitterPlan[]{
 if(!validDpi(grid.dpi))return [];
 const byId=new Map(carriers.map(c=>[c.id,c])),out:NativeEmitterPlan[]=[];
 for(const light of state.lights){
  if(!light.enabled||light.intensity<=0||light.decorative||(light.projection==="line"||light.projection==="rotatingBeam"||light.projection==="searchBeam"||light.projection==="hearth"||light.projection==="windowBeam"||light.projection==="wall"&&light.length!==undefined)||!light.walls||light.zoneId||light.anchor.kind==="shape")continue;
  const carrier=light.anchor.kind==="token"?byId.get(light.anchor.itemId):undefined;
  if(light.anchor.kind==="token"&&(!carrier||!carrier.visible))continue;
  const position=light.anchor.kind==="fixed"?{x:light.anchor.x,y:light.anchor.y}:carrier?.position;
  const outer=unitToPixels(light.outer,light.unit,grid),bright=unitToPixels(light.bright,light.unit,grid);
  if(!position||![position.x,position.y,carrier?.rotation??0].every(Number.isFinite)||outer===undefined||bright===undefined||!Number.isFinite(outer)||!Number.isFinite(bright)||outer<=0||bright<0)continue;
  const radius=Math.min(outer,NATIVE_VISION_RANGE_MAX),angle=light.shape==="circle"?360:light.coneAngle,zIndex=carrier?elevationOf(carrier):0,rotation=((light.direction+(carrier?.rotation??0))%360+360)%360;
  const data={id:light.id,tokenId:carrier?.id,position,rotation,angle,radius,bright:Math.min(bright,radius),zIndex,...nativeVisionEdges(angle)};
  const signature=JSON.stringify([data.id,data.tokenId??null,carrier?null:position,light.direction,angle,radius,data.bright,zIndex,data.innerAngle,data.falloff]);
  out.push({...data,signature});if(out.length>=NATIVE_EMITTER_LIMIT)break;
 }
 return out;
}
export function carriedLightRadius(emitters:readonly NativeEmitterPlan[],id:string,zIndex:number){
 return Math.max(0,...emitters.filter(p=>p.tokenId===id&&p.angle===360&&p.zIndex===zIndex).map(p=>p.radius));
}
export function reconcileNativeEmitters(items:readonly NativeEmitterItem[],plans:readonly NativeEmitterPlan[]){
 return reconcileIndexed(items,plans,NATIVE_EMITTER_OWNER,nativeEmitterOwned,(i,p)=>i.layer==="FOG"&&i.metadata[NATIVE_EMITTER_OWNER]===p.signature&&i.visible===true&&i.lightType==="SECONDARY"&&i.attachedTo===p.tokenId&&i.zIndex===p.zIndex&&i.disableAutoZIndex===true&&i.sourceRadius===0&&i.falloff===(p.falloff??0)&&i.innerAngle===(p.innerAngle??p.angle)&&i.outerAngle===p.angle&&typeof i.attenuationRadius==="number"&&Math.abs(i.attenuationRadius-p.radius)<.1&&(p.tokenId?i.disableAttachmentBehavior?.includes("COPY")&&i.disableAttachmentBehavior.includes("SCALE"):i.position?.x===p.position.x&&i.position?.y===p.position.y&&i.rotation===p.rotation));
}
