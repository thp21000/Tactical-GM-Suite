import type {LightScene,LightPoint} from "./lightModel.ts";
import type {RangeGridInfo} from "../range/rangeTypes";
import {unitToPixels,validDpi} from "../range/services/rangeUnits.ts";
import {elevationOf} from "./architectureElevationModel.ts";
import {nativeEmitterOwned,NATIVE_EMITTER_OWNER} from "./nativePlayerOwnership.ts";
export const NATIVE_EMITTER_LIMIT=12,NATIVE_EMITTER_CELLS=12;
export type EmitterCarrier={id:string;position:LightPoint;rotation:number;visible:boolean;elevation?:number};
export type NativeEmitterPlan={id:string;tokenId?:string;position:LightPoint;rotation:number;angle:number;radius:number;bright:number;zIndex:number;signature:string};
export type NativeEmitterItem={id:string;type:string;layer?:string;metadata:Record<string,unknown>;position?:LightPoint;rotation?:number;visible?:boolean;attachedTo?:string;attenuationRadius?:number;sourceRadius?:number;innerAngle?:number;outerAngle?:number;falloff?:number;lightType?:string;zIndex?:number;disableAutoZIndex?:boolean;disableAttachmentBehavior?:string[]};
// Native fog lights have no color and sourceRadius is shadow softness, not a
// bright-light boundary. Use the existing outer radius, with hard shadows.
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
  const radius=Math.min(outer,grid.dpi*NATIVE_EMITTER_CELLS,6000),angle=light.shape==="circle"?360:light.coneAngle,zIndex=carrier?elevationOf(carrier):0,rotation=((light.direction+(carrier?.rotation??0))%360+360)%360;
  const data={id:light.id,tokenId:carrier?.id,position,rotation,angle,radius,bright:Math.min(bright,radius),zIndex};
  const signature=JSON.stringify([data.id,data.tokenId??null,carrier?null:position,light.direction,angle,radius,data.bright,zIndex]);
  out.push({...data,signature});if(out.length>=NATIVE_EMITTER_LIMIT)break;
 }
 return out;
}
export function carriedLightRadius(emitters:readonly NativeEmitterPlan[],id:string,zIndex:number){
 return Math.max(0,...emitters.filter(p=>p.tokenId===id&&p.angle===360&&p.zIndex===zIndex).map(p=>p.radius));
}
export function reconcileNativeEmitters(items:readonly NativeEmitterItem[],plans:readonly NativeEmitterPlan[]){
 const owned=items.filter(nativeEmitterOwned),keep=new Set<string>(),add:NativeEmitterPlan[]=[];
 for(const p of plans){
  const match=owned.find(i=>!keep.has(i.id)&&i.layer==="FOG"&&i.metadata[NATIVE_EMITTER_OWNER]===p.signature&&i.visible===true&&i.lightType==="SECONDARY"&&i.attachedTo===p.tokenId&&i.zIndex===p.zIndex&&i.disableAutoZIndex===true&&i.sourceRadius===0&&i.falloff===0&&i.innerAngle===p.angle&&i.outerAngle===p.angle&&typeof i.attenuationRadius==="number"&&Math.abs(i.attenuationRadius-p.radius)<.1&&(p.tokenId?i.disableAttachmentBehavior?.includes("COPY")&&i.disableAttachmentBehavior.includes("SCALE"):i.position?.x===p.position.x&&i.position?.y===p.position.y&&i.rotation===p.rotation));
  if(match)keep.add(match.id);else add.push(p);
 }
 return {add,remove:owned.filter(i=>!keep.has(i.id)).map(i=>i.id)};
}
