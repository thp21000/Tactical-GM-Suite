import {nativeVisionEdges} from "./nativeBeamEdges.ts";
import {rayBounds,mayConstrain} from "./nativeVisionBounds.ts";
import {obstacleSight,type ArchitectureScene,type WallPoint} from "./architectureModel.ts";
import {elevationOf} from "./architectureElevationModel.ts";
import type {NativeEmitterPlan} from "./nativeEmitterModel.ts";
import type {NativePlayerPlan} from "./nativePlayerVisionModel.ts";
export const MAX_LIT_PATCHES=16;
const dist=(a:WallPoint,b:WallPoint)=>Math.hypot(a.x-b.x,a.y-b.y);
const cross=(a:WallPoint,b:WallPoint,c:WallPoint)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
export function pointSegment(p:WallPoint,a:WallPoint,b:WallPoint){
 const dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy;
 const t=l?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/l)):0;
 return dist(p,{x:a.x+t*dx,y:a.y+t*dy});
}
export function segmentDistance(a:WallPoint,b:WallPoint,c:WallPoint,d:WallPoint){
 const ab1=cross(a,b,c),ab2=cross(a,b,d),cd1=cross(c,d,a),cd2=cross(c,d,b);
 if((ab1===0||ab2===0||Math.sign(ab1)!==Math.sign(ab2))&&(cd1===0||cd2===0||Math.sign(cd1)!==Math.sign(cd2))&&Math.max(a.x,b.x)>=Math.min(c.x,d.x)&&Math.max(c.x,d.x)>=Math.min(a.x,b.x)&&Math.max(a.y,b.y)>=Math.min(c.y,d.y)&&Math.max(c.y,d.y)>=Math.min(a.y,b.y))return 0;
 return Math.min(pointSegment(a,c,d),pointSegment(b,c,d),pointSegment(c,a,b),pointSegment(d,a,b));
}
export function coneClearance(p:WallPoint,observer:{position:WallPoint;angle:number;rotation:number}){
 if(observer.angle>=360)return Infinity;
 const d=dist(p,observer.position);if(d===0)return 0;
 const radians=observer.rotation*Math.PI/180;
 const dot=((p.x-observer.position.x)*Math.sin(radians)-(p.y-observer.position.y)*Math.cos(radians))/d;
 const remaining=observer.angle*Math.PI/360-Math.acos(Math.max(-1,Math.min(1,dot)));
 return remaining<=0?0:d*Math.sin(Math.min(Math.PI/2,remaining));
}
export function segmentsAt(state:ArchitectureScene,elevation:number){
 return state.paths.filter(p=>p.enabled&&!p.open&&obstacleSight(p)!=="none"&&elevationOf(p)>=elevation).flatMap(p=>p.points.slice(1).map((b,i)=>({a:p.points[i],b})).concat(p.closed?[{a:p.points[p.points.length-1],b:p.points[0]}]:[]));
}
// A per-planning-pass elevation cache. Exact distance remains the final
// authority; far wall bounds are only used to skip irrelevant computations.
export function createWallClearance(state:ArchitectureScene){
 const floors=new Map<number,{a:WallPoint;b:WallPoint;bounds:ReturnType<typeof rayBounds>}[]>();
 return (elevation:number,a:WallPoint,b:WallPoint,cap:number)=>{
  let walls=floors.get(elevation);
  if(!walls){walls=segmentsAt(state,elevation).map(w=>({...w,bounds:rayBounds(w.a,w.b)}));floors.set(elevation,walls);}
  const ray=rayBounds(a,b);
  let radius=cap;
  for(const w of walls){
   if(mayConstrain(ray,w.bounds,radius))radius=Math.min(radius,segmentDistance(a,b,w.a,w.b));
   if(radius<=0)return 0;
  }
  return radius;
 };
}
// For a candidate disk, all rays from the observer/emitter to points in the
// disk lie inside the respective centre-line capsule. Clearance from every
// wall therefore conservatively bounds the disk. One-sided walls count on
// both sides here. Never use a remote emitter itself as an unbounded revealer.
type LitDisk={position:WallPoint;radius:number;band:"bright"|"dim"};
const angles=[0,45,90,135,180,225,270,315];
// Bounded deterministic candidate sampling. The candidate itself is not a
// visibility test: each returned disk is independently constrained below.
function candidatePositions(o:NativePlayerPlan,lamp:NativeEmitterPlan){
 const d=dist(o.position,lamp.position),dx=d?(lamp.position.x-o.position.x)/d:1,dy=d?(lamp.position.y-o.position.y)/d:0;
 const lo=Math.max(0,d-lamp.radius),hi=Math.min(d,o.radius);
 const out:WallPoint[]=[];
 if(hi>=lo)for(const t of [0,.25,.5,.75,1]){
  const a=lo+(hi-lo)*t;
  out.push({x:o.position.x+dx*a,y:o.position.y+dy*a});
 }
 // Off-axis sampling reaches directional beams and penumbra rings without
 // expanding an existing disk beyond either source's actual boundaries.
 for(const fraction of [.25,.5,.75])for(const offset of angles){
  const rad=(lamp.rotation+offset)*Math.PI/180,r=lamp.radius*fraction;
  out.push({x:lamp.position.x+Math.sin(rad)*r,y:lamp.position.y-Math.cos(rad)*r});
 }
 if(lamp.bright>0&&lamp.bright<lamp.radius){
  const r=(lamp.bright+lamp.radius)/2;
  for(const offset of angles){
   const rad=(lamp.rotation+offset)*Math.PI/180;
   out.push({x:lamp.position.x+Math.sin(rad)*r,y:lamp.position.y-Math.cos(rad)*r});
  }
 }
 return out;
}
export function planFixedLitPatches(observers:readonly NativePlayerPlan[],emitters:readonly NativeEmitterPlan[],state:ArchitectureScene,limit?:(observer:NativePlayerPlan,lamp:NativeEmitterPlan,position:WallPoint,radius:number)=>number):NativePlayerPlan[]{
 if(!state.native||!state.playerVision||!state.nativeLighting||state.magicalDarkness)return [];
 const patches:NativePlayerPlan[]=[],wallClearance=createWallClearance(state);
 // At most two disks per pair: one entirely inside bright light, one entirely
 // in the dim annulus. Each disk is still an AUXILIARY source, not a fog band.
 const pairs:{observer:NativePlayerPlan;lamp:NativeEmitterPlan;disks:LitDisk[]}[]=[];
 for(const o of observers){
  for(const lamp of emitters){
   if(lamp.zIndex!==o.zIndex)continue;
   if(![o.radius,o.angle,o.rotation,o.position.x,o.position.y,lamp.radius,lamp.bright,lamp.angle,lamp.rotation,lamp.position.x,lamp.position.y].every(Number.isFinite)||o.radius<=0||lamp.radius<=0||o.angle<=0||o.angle>360||lamp.angle<=0||lamp.angle>360)continue;
   const d=dist(o.position,lamp.position);if(d>=o.radius+lamp.radius)continue;
   const bright=Math.max(0,Math.min(lamp.bright,lamp.radius));
   const best:Partial<Record<LitDisk["band"],LitDisk>>={};
   for(const position of candidatePositions(o,lamp)){
    const observerDistance=dist(o.position,position),lightDistance=dist(lamp.position,position);
    let radius=Math.min(o.radius-observerDistance,lamp.radius-lightDistance,coneClearance(position,o),coneClearance(position,lamp));
    const band=lightDistance<bright?"bright":"dim";
    radius=Math.min(radius,band==="bright"?bright-lightDistance:lightDistance-bright);
    // When there is no bright core, no inner boundary needs to be excluded.
    if(bright===0)radius=Math.min(o.radius-observerDistance,lamp.radius-lightDistance,coneClearance(position,o),coneClearance(position,lamp));
    if(radius<=2)continue;
    radius=wallClearance(o.zIndex,o.position,position,radius);
    if(radius<=2)continue;
    radius=wallClearance(o.zIndex,lamp.position,position,radius);
    if(radius<=2)continue;
    if(limit)radius=Math.min(radius,limit(o,lamp,position,radius));
    radius=Math.floor(radius-2);
    const previous=best[band];
    if(radius>0&&(!previous||radius>previous.radius))best[band]={position,radius,band};
   }
   const disks=[best.bright,best.dim].filter((x):x is LitDisk=>!!x).sort((a,b)=>b.radius-a.radius);
   if(disks.length)pairs.push({observer:o,lamp,disks});
  }
 }
 // Preserve observer priority from the authorized source planner. Each
 // observer gets one validated disk before any gets a second. Within a row,
 // prefer the largest disk of each emitter before its second band.
 const grouped=new Map<string,typeof pairs>();
 for(const pair of pairs){const row=grouped.get(pair.observer.tokenId);if(row)row.push(pair);else grouped.set(pair.observer.tokenId,[pair]);}
 const rows=[...grouped.values()].map(row=>{
  row.sort((a,b)=>b.disks[0].radius-a.disks[0].radius||a.lamp.id.localeCompare(b.lamp.id));
  return [0,1].flatMap(round=>row.flatMap(({observer,lamp,disks})=>disks[round]?[{observer,lamp,disk:disks[round]}]:[]));
 });
 for(let round=0;round<MAX_LIT_PATCHES;round++)for(const row of rows){
  const candidate=row[round];if(!candidate)continue;
  const {observer:o,lamp,disk}=candidate;
  const signature=JSON.stringify(["fixed-lit",o.tokenId,lamp.id,disk.band,disk.position,disk.radius,o.zIndex]);
  patches.push({...o,position:disk.position,radius:disk.radius,band:disk.band,fixed:true,angle:360,...nativeVisionEdges(360,"patch"),rotation:0,lightType:"AUXILIARY",render:"color",signature});
  if(patches.length>=MAX_LIT_PATCHES)return patches;
 }
 return patches;
}
