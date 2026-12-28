import {nativeVisionEdges} from "./nativeBeamEdges.ts";
import type {ArchitectureScene,WallPoint} from "./architectureModel.ts";
import type {LightLevel} from "./environmentModel.ts";
import type {NativePlayerPlan} from "./nativePlayerVisionModel.ts";
import {rayBounds,shapeBounds,mayConstrain} from "./nativeVisionBounds.ts";
import {coneClearance,pointSegment,segmentDistance,createWallClearance} from "./nativeMixedLightModel.ts";
import {containsZone,paintedContains,zoneOperations,magicalDarknessAt,type ZoneScene,type PaintedShape} from "./zoneModel.ts";
export const MAX_ZONE_VISION_PATCHES=16;
const dist=(a:WallPoint,b:WallPoint)=>Math.hypot(a.x-b.x,a.y-b.y);
const edges=(s:Extract<PaintedShape,{k:"rect"|"poly"}>)=>{
 const p=s.k==="rect"?[s.x,s.y,s.x+s.w,s.y,s.x+s.w,s.y+s.h,s.x,s.y+s.h]:s.p;
 return Array.from({length:p.length/2},(_,i)=>({a:{x:p[i*2],y:p[i*2+1]},b:{x:p[(i*2+2)%p.length],y:p[(i*2+3)%p.length]}}));
};
const brushSegments=(s:Extract<PaintedShape,{k:"brush"}>)=>Array.from({length:Math.max(1,s.p.length/2-1)},(_,i)=>({a:{x:s.p[i*2],y:s.p[i*2+1]},b:{x:s.p[Math.min(i*2+2,s.p.length-2)],y:s.p[Math.min(i*2+3,s.p.length-1)]}}));
export function ruleZones(zones:ZoneScene):ZoneScene{
 return {v:1,zones:zones.zones.filter(z=>z.enabled&&(z.ruleLight!==undefined&&z.ruleLight!=="inherit"||!!z.darkness))};
}
export function localRuleLight(zones:ZoneScene,ambient:LightLevel,p:WallPoint):LightLevel{
 for(let i=zones.zones.length-1;i>=0;i--){
  const z=zones.zones[i];if(z.enabled&&z.ruleLight&&z.ruleLight!=="inherit"&&containsZone(z,p))return z.ruleLight;
 }
 return ambient;
}
// Distance to every primitive boundary. Taking the minimum across all
// painted operations (even overwritten ones) is intentionally conservative.
export function shapeBoundaryClearance(s:PaintedShape,p:WallPoint):number{
 if(s.k==="circle")return Math.abs(dist(p,s)-s.r);
 if(s.k==="brush")return Math.min(...brushSegments(s).map(e=>Math.abs(pointSegment(p,e.a,e.b)-s.r)));
 return Math.min(...edges(s).map(e=>pointSegment(p,e.a,e.b)));
}
function solidClearance(s:PaintedShape,a:WallPoint,b:WallPoint):number{
 if(paintedContains(s,a)||paintedContains(s,b))return 0;
 if(s.k==="circle")return Math.max(0,pointSegment(s,a,b)-s.r);
 if(s.k==="brush")return Math.max(0,Math.min(...brushSegments(s).map(e=>segmentDistance(a,b,e.a,e.b)))-s.r);
 return Math.min(...edges(s).map(e=>segmentDistance(a,b,e.a,e.b)));
}
// All positive shapes in blocking magical zones are conservatively treated
// as opaque for ordinary sight. Erasures/clear overrides may under-reveal,
// but cannot open an unverified path through a magical blocker.
export function createMagicRayClearance(zones:ZoneScene){
 const blockers=zones.zones.filter(z=>z.enabled&&z.darkness==="block").flatMap(z=>zoneOperations(z).filter(op=>!op.erase).map(op=>({shape:op.shape,bounds:shapeBounds(op.shape)})));
 return (a:WallPoint,b:WallPoint,cap=Infinity):number=>{
  const ray=rayBounds(a,b);let radius=cap;
  for(const {shape,bounds} of blockers){
   if(mayConstrain(ray,bounds,radius))radius=Math.min(radius,solidClearance(shape,a,b));
   if(radius<=0)return 0;
  }
  return radius;
 };
}
export function magicRayClearance(zones:ZoneScene,a:WallPoint,b:WallPoint):number{return createMagicRayClearance(zones)(a,b);}

const anchors=(s:PaintedShape):WallPoint[]=>{
 if(s.k==="circle")return [{x:s.x,y:s.y}];
 if(s.k==="rect")return [{x:s.x+s.w/2,y:s.y+s.h/2}];
 const points=Array.from({length:s.p.length/2},(_,i)=>({x:s.p[2*i],y:s.p[2*i+1]}));
 return [{x:points.reduce((n,p)=>n+p.x,0)/points.length,y:points.reduce((n,p)=>n+p.y,0)/points.length},...points.filter((_,i)=>i%Math.max(1,Math.ceil(points.length/4))===0)];
};
export type ZoneObserverPlans={bright:readonly NativePlayerPlan[];dim:readonly NativePlayerPlan[];dark:readonly NativePlayerPlan[];magic:readonly NativePlayerPlan[]};
type Candidate={plan:NativePlayerPlan;radius:number;position:WallPoint;band:LightLevel};
export function planZoneVision(plans:ZoneObserverPlans,zones:ZoneScene,ambient:LightLevel,state:ArchitectureScene,globalMagic=false):NativePlayerPlan[]{
 if(!state.native||!state.playerVision)return [];
 const active=ruleZones(zones),shapes=active.zones.flatMap(z=>zoneOperations(z).map(op=>({shape:op.shape,bounds:shapeBounds(op.shape)})));
 const wallClearance=createWallClearance(state),magicClearance=createMagicRayClearance(active);
 const darkById=new Map(plans.dark.map(p=>[p.tokenId,p])),magicById=new Map(plans.magic.map(p=>[p.tokenId,p])),dimById=new Map(plans.dim.map(p=>[p.tokenId,p]));
 const candidates:Candidate[][]=[];
 for(const o of plans.bright){
  const dark=darkById.get(o.tokenId),magic=magicById.get(o.tokenId),dim=dimById.get(o.tokenId);
  const maxRadius=Math.max(o.radius,dark?.radius??0,magic?.radius??0,dim?.radius??0);
  const origin=rayBounds(o.position,o.position);
  const relevant=shapes.filter(s=>mayConstrain(origin,s.bounds,maxRadius));
  const points=[o.position,...relevant.flatMap(s=>anchors(s.shape))];
  for(const fraction of [.25,.5,.75])for(let i=0;i<12;i++){
   const angle=(o.rotation+i*30)*Math.PI/180,r=o.radius*fraction;
   points.push({x:o.position.x+Math.sin(angle)*r,y:o.position.y-Math.cos(angle)*r});
  }
  const found:Candidate[]=[];
  for(const position of points){
   if(![position.x,position.y].every(Number.isFinite)||dist(o.position,position)>maxRadius)continue;
   const magical=globalMagic||magicalDarknessAt(active,position);
   const band=magical?"dark":localRuleLight(active,ambient,position);
   const plan=magical?magic:band==="bright"?o:band==="dim"?dim:dark;
   if(!plan)continue;
   let radius=Math.min(plan.radius-dist(plan.position,position),coneClearance(position,plan));
   if(radius<=2)continue;
   const point=rayBounds(position,position);
   for(const s of relevant){if(mayConstrain(point,s.bounds,radius))radius=Math.min(radius,shapeBoundaryClearance(s.shape,position));if(radius<=2)break;}
   if(radius<=2)continue;
   if(!magic)radius=magicClearance(plan.position,position,radius);
   if(radius<=2)continue;
   radius=wallClearance(plan.zIndex,plan.position,position,radius);
   radius=Math.floor(radius-2);
   if(radius>0)found.push({plan,position,radius,band});
  }
  // Prefer one disk of each light level, then additional non-overlapping
  // coverage. This avoids spending the entire budget on one bright room.
  found.sort((a,b)=>b.radius-a.radius);
  const selected:Candidate[]=[];
  // With many observers the first round may be the only one available.
  // Choose the largest validated disk first, then diversify light bands.
  if(found.length)selected.push(found[0]);
  for(const band of ["bright","dim","dark"] as const){if(selected.some(c=>c.band===band))continue;const first=found.find(c=>c.band===band);if(first)selected.push(first);}
  for(const c of found)if(!selected.includes(c)&&selected.every(s=>dist(c.position,s.position)>.65*(c.radius+s.radius))){selected.push(c);if(selected.length>=MAX_ZONE_VISION_PATCHES)break;}
  if(selected.length)candidates.push(selected);
 }
 const out:NativePlayerPlan[]=[];
 for(let round=0;round<MAX_ZONE_VISION_PATCHES;round++)for(const row of candidates){
  const c=row[round];if(!c)continue;
  const {plan,position,radius,band}=c;
  out.push({...plan,position,radius,rotation:0,angle:360,...nativeVisionEdges(360,"patch"),lightType:"AUXILIARY",fixed:true,...(band==="dark"?{}:{band}),signature:JSON.stringify(["zone-lit",plan.tokenId,position,radius,band,plan.zIndex])});
  if(out.length>=MAX_ZONE_VISION_PATCHES)return out;
 }
 return out;
}
// Artificial light patches may cross mundane lighting boundaries, but
// never a magical blocking zone. Check both observer and emitter capsules.
export function createZoneEmitterLimit(zones:ZoneScene){
 const clearance=createMagicRayClearance(zones);
 return (observer:NativePlayerPlan,emitter:{position:WallPoint},p:WallPoint,radius:number)=>clearance(emitter.position,p,clearance(observer.position,p,radius));
}
export function zoneEmitterLimit(zones:ZoneScene,observer:NativePlayerPlan,emitter:{position:WallPoint},p:WallPoint,radius:number){
 return createZoneEmitterLimit(zones)(observer,emitter,p,radius);
}
