import {nativeVisionEdges,NATIVE_VISION_RANGE_MAX} from "./nativeBeamEdges.ts";
import {reconcileIndexed} from "./nativeReconcileIndex.ts";
import {lightAnchorPosition,type LightScene,type LightPoint,type LightWall} from "./lightModel.ts";
import {beamOffset,beamSpot,movingProjection} from "./lightBeamMotion.ts";
import {safeSearchSpotRadius} from "./nativeBeamEdges.ts";
import {emitterDistance,type ShapeEmitter} from "./lightCarrierGeometry.ts";
import {containsZone,zoneOperations,type ZoneScene} from "./zoneModel.ts";
import {shapeBoundaryClearance} from "./nativeZoneVisionModel.ts";
import type {RangeGridInfo} from "../range/rangeTypes";
import {unitToPixels,validDpi} from "../range/services/rangeUnits.ts";
import {elevationOf} from "./architectureElevationModel.ts";
import {nativeEmitterOwned,NATIVE_EMITTER_OWNER} from "./nativePlayerOwnership.ts";
export const NATIVE_EMITTER_LIMIT=16,NATIVE_EMITTER_CELLS=12;
export type EmitterCarrier={id:string;position:LightPoint;rotation:number;visible:boolean;elevation?:number;emitter?:ShapeEmitter};
export type NativeEmitterPlan={id:string;tokenId?:string;position:LightPoint;rotation:number;angle:number;radius:number;bright:number;zIndex:number;signature:string;innerAngle?:number;falloff?:number;sourceId?:string;sampled?:true;clipped?:true};
export type NativeEmitterItem={id:string;type:string;layer?:string;metadata:Record<string,unknown>;position?:LightPoint;rotation?:number;visible?:boolean;attachedTo?:string;attenuationRadius?:number;sourceRadius?:number;innerAngle?:number;outerAngle?:number;falloff?:number;lightType?:string;zIndex?:number;disableAutoZIndex?:boolean;disableAttachmentBehavior?:string[]};
// Native lights use the configured outer radius up to the world-space safety
// cap. Feather only their outer edges; sourceRadius stays zero so walls remain hard.
type EmitterOptions={motion?:{seconds:number;frozen:boolean};walls?:readonly LightWall[]|null;zones?:ZoneScene};
// At least one central emitter per configured light, including tubes, areas,
// moving beams and shape carriers. Optional extra validated emitting points
// are added after every central source so one large light cannot starve others.
// A bounded union is deliberately conservative, not a pixel-perfect fog mask.
export function planNativeEmitters(state:LightScene,carriers:readonly EmitterCarrier[],grid:RangeGridInfo,options:EmitterOptions={}):NativeEmitterPlan[]{
 if(!validDpi(grid.dpi))return [];
 const byId=new Map(carriers.map(c=>[c.id,c])),out:NativeEmitterPlan[]=[],extras:NativeEmitterPlan[]=[];
 for(const light of state.lights){
  if(!light.enabled||light.intensity<=0)continue;
  const carrier=light.anchor.kind!=="fixed"?byId.get(light.anchor.itemId):undefined;
  if(light.anchor.kind!=="fixed"&&(!carrier||!carrier.visible))continue;
  if(light.anchor.kind==="shape"&&(!carrier?.emitter||emitterDistance(carrier.emitter,{x:0,y:0},0)>.001))continue;
  const position=lightAnchorPosition(light.anchor,carrier);
  const outer=unitToPixels(light.outer,light.unit,grid),bright=unitToPixels(light.bright,light.unit,grid);
  if(!position||![position.x,position.y,carrier?.rotation??0].every(Number.isFinite)||outer===undefined||bright===undefined||!Number.isFinite(outer)||!Number.isFinite(bright)||outer<=0||bright<0)continue;
  const moving=movingProjection(light.projection),motion=options.motion??{seconds:0,frozen:true};
  const turn=light.beamMotion?beamOffset(light.beamMotion,motion.seconds,motion.frozen):0;
  const rotation=((light.direction+(carrier?.rotation??0)+turn)%360+360)%360,angle=light.shape==="circle"?360:light.coneAngle,zIndex=carrier?elevationOf(carrier):0;
  const steady=motion.frozen||light.animation==="steady"||light.animationStrength===0;
  const range=Math.min(outer,NATIVE_VISION_RANGE_MAX)*(moving&&!steady?1-.5*(light.animationStrength??100)/100:1);
  const spot=light.projection==="searchBeam"&&light.beamMotion?beamSpot(range,light.beamMotion):null;
  const zone=light.zoneId?options.zones?.zones.find(z=>z.id===light.zoneId&&z.enabled&&!z.mapAnchor?.auto):undefined;
  if(light.zoneId&&!zone)continue;
  const make=(pos:LightPoint,r:number,b:number,a:number,rot:number,sample?:string):NativeEmitterPlan|null=>{
   // An entire native disk must stay in the configured painted zone. If the
   // source is outside, do not reveal an unverified clipped region.
   if(zone){if(!containsZone(zone,pos))return null;r=Math.min(r,...zoneOperations(zone).map(op=>shapeBoundaryClearance(op.shape,pos)));}
   if(!(r>.1))return null;
   const tokenId=light.anchor.kind==="token"&&!light.anchor.dx&&!light.anchor.dy&&!sample&&!moving&&!zone?carrier?.id:undefined;
   const id=sample?JSON.stringify([light.id,sample]):light.id;
   const data={id,tokenId,position:pos,rotation:rot,angle:a,radius:r,bright:Math.min(b,r),zIndex,...nativeVisionEdges(a),...(sample?{sourceId:light.id,sampled:true as const}:{}),...(zone?{clipped:true as const}:{})};
   const signature=JSON.stringify([id,tokenId??null,tokenId?null:pos,tokenId?light.direction:rot,a,r,data.bright,zIndex,data.innerAngle,data.falloff]);
   return {...data,signature};
  };
  const main=make(position,spot?spot.distance+spot.radius:range,bright,angle,rotation);
  if(main)out.push(main);
  // Extra offsets are only accepted when the native wall snapshot is known
  // and a continuous path from the real source to the sample is verified.
  if(options.walls){
   const axis={x:Math.sin(rotation*Math.PI/180),y:-Math.cos(rotation*Math.PI/180)};
   const extent=light.length===undefined?undefined:unitToPixels(light.length,light.unit,grid);
   const offsets:LightPoint[]=[];
   if(extent!==undefined&&extent>0){
    const half=extent/2;
    if(light.projection==="hearth")for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]])offsets.push({x:x*half,y:y*half});
    else if(light.projection==="line"||light.projection==="wall"||light.projection==="windowBeam"){
     const v=light.projection==="line"?axis:{x:-axis.y,y:axis.x};
     offsets.push({x:v.x*half,y:v.y*half},{x:-v.x*half,y:-v.y*half});
    }
   }
   if(light.anchor.kind==="shape"&&carrier?.emitter){
    const rot=carrier.rotation*Math.PI/180,c=Math.cos(rot),q=Math.sin(rot),pts=carrier.emitter.points;
    for(let i=0;i<pts.length;i+=Math.max(2,Math.ceil(pts.length/8)*2)){const x=pts[i]*.9,y=pts[i+1]*.9;offsets.push({x:x*c-y*q,y:x*q+y*c});}
   }
   for(const [i,o] of offsets.entries()){
    const pos={x:position.x+o.x,y:position.y+o.y};
    // Limit the whole remote disk to a wall-free source-to-disk capsule,
    // preserving the graphical renderer's central-source occlusion.
    const safe=safeSearchSpotRadius(position,pos,range,options.walls);
    const plan=make(pos,safe,bright,angle,rotation,"area"+i);if(plan)extras.push(plan);
   }
   if(spot){
    const pos={x:position.x+axis.x*spot.distance,y:position.y+axis.y*spot.distance};
    const safe=safeSearchSpotRadius(position,pos,spot.radius,options.walls);
    const plan=make(pos,safe,bright>0?safe:0,360,0,"spot");if(plan)extras.push(plan);
   }
  }
  if(out.length>=NATIVE_EMITTER_LIMIT)break;
 }
 return [...out,...extras.slice(0,Math.max(0,32-out.length))];
}
export function carriedLightRadius(emitters:readonly NativeEmitterPlan[],id:string,zIndex:number){
 return Math.max(0,...emitters.filter(p=>p.tokenId===id&&!p.clipped&&!p.sampled&&p.angle===360&&p.zIndex===zIndex).map(p=>p.radius));
}
export function reconcileNativeEmitters(items:readonly NativeEmitterItem[],plans:readonly NativeEmitterPlan[]){
 return reconcileIndexed(items,plans,NATIVE_EMITTER_OWNER,nativeEmitterOwned,(i,p)=>i.layer==="FOG"&&i.metadata[NATIVE_EMITTER_OWNER]===p.signature&&i.visible===true&&i.lightType==="SECONDARY"&&i.attachedTo===p.tokenId&&i.zIndex===p.zIndex&&i.disableAutoZIndex===true&&i.sourceRadius===0&&i.falloff===(p.falloff??0)&&i.innerAngle===(p.innerAngle??p.angle)&&i.outerAngle===p.angle&&typeof i.attenuationRadius==="number"&&Math.abs(i.attenuationRadius-p.radius)<.1&&(p.tokenId?i.disableAttachmentBehavior?.includes("COPY")&&i.disableAttachmentBehavior.includes("SCALE"):i.position?.x===p.position.x&&i.position?.y===p.position.y&&i.rotation===p.rotation));
}
