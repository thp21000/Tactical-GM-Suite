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

// Uniform night: darkness and the visible illuminated region are different
// fields. Do not split the visible region into mutually exclusive bright and
// dim disks (that creates isolated round holes and a black ring).
export const MAX_CONTINUOUS_LIT_PATCHES=32;
const distanceToRay=(p:WallPoint,a:WallPoint,dx:number,dy:number)=>{
 const n=dx*dx+dy*dy;if(n<1e-12)return dist(p,a);
 const t=Math.max(0,((p.x-a.x)*dx+(p.y-a.y)*dy)/n);
 return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
};
// A segment casts a wedge from the real origin. Its boundary consists of
// the segment and two rays starting at its endpoints, directed away from
// the origin. A disk outside the wedge cannot touch it if its radius is
// smaller than the distance to ALL these boundaries. Unlike a constant-
// width capsule this does not shrink every disk because a wall is near an
// origin but off to the side. Treat one-sided walls as opaque here.
export function shadowDiskClearance(origin:WallPoint,point:WallPoint,a:WallPoint,b:WallPoint,cap:number){
 if(segmentDistance(origin,point,a,b)<=1e-7)return 0;
 return Math.min(cap,pointSegment(point,a,b),distanceToRay(point,a,a.x-origin.x,a.y-origin.y),distanceToRay(point,b,b.x-origin.x,b.y-origin.y));
}
function createShadowClearance(state:ArchitectureScene){
 const floors=new Map<number,{a:WallPoint;b:WallPoint;bounds:ReturnType<typeof rayBounds>}[]>();
 return (elevation:number,origin:WallPoint,p:WallPoint,cap:number)=>{
  let walls=floors.get(elevation);
  if(!walls){walls=segmentsAt(state,elevation).map(w=>({...w,bounds:rayBounds(w.a,w.b)}));floors.set(elevation,walls);}
  const ray=rayBounds(origin,p);let radius=cap;
  for(const w of walls){
   if(mayConstrain(ray,w.bounds,radius))radius=shadowDiskClearance(origin,p,w.a,w.b,radius);
   if(radius<=.25)return 0;
  }
  return radius;
 };
}
type CoverageDisk=LitDisk&{observer:NativePlayerPlan;lamp:NativeEmitterPlan;probes:WallPoint[];uncovered:number;brightUncovered:number;};
const probeOffsets=[{x:0,y:0},...Array.from({length:8},(_,i)=>({x:.8*Math.cos(i*Math.PI/4),y:.8*Math.sin(i*Math.PI/4)}))];
const countBits=(v:number)=>{let n=0;while(v){v&=v-1;n++;}return n;};
function coverageCandidates(o:NativePlayerPlan,l:NativeEmitterPlan){
 const out=candidatePositions(o,l);
 out.push(o.position,l.position);
 // Sample the intersection, not the entire scene. Polar candidates give
 // large circles first; a bounded grid finds additional coverage near walls.
 const x0=Math.max(o.position.x-o.radius,l.position.x-l.radius),x1=Math.min(o.position.x+o.radius,l.position.x+l.radius);
 const y0=Math.max(o.position.y-o.radius,l.position.y-l.radius),y1=Math.min(o.position.y+o.radius,l.position.y+l.radius);
 for(let y=0;y<9;y++)for(let x=0;x<9;x++)out.push({x:x0+(x1-x0)*(x+.5)/9,y:y0+(y1-y0)*(y+.5)/9});
 return out;
}
/** Local union of validated illuminated regions. Each circle is fully inside
 * an authorized observer's field, a lamp's range and both shadow-free regions.
 * A full-range circle may cross the bright/dim boundary: both bands are
 * visible. Optional bright-only circles retain the color distinction.
 * Budget is global and overlapping circles from multiple observers compete
 * by new covered area, rather than consuming one slot per token per lamp. */
export function planContinuousLitPatches(observers:readonly NativePlayerPlan[],emitters:readonly NativeEmitterPlan[],state:ArchitectureScene,budget=MAX_CONTINUOUS_LIT_PATCHES):NativePlayerPlan[]{
 if(!state.native||!state.playerVision||state.magicalDarkness||!Number.isInteger(budget)||budget<=0)return [];
 budget=Math.min(budget,MAX_CONTINUOUS_LIT_PATCHES);
 const clearance=createShadowClearance(state),pool:CoverageDisk[]=[],seen=new Set<string>();
 for(const o of observers)for(const lamp of emitters){
  if(lamp.zIndex!==o.zIndex||![o.radius,o.angle,o.rotation,o.position.x,o.position.y,lamp.radius,lamp.bright,lamp.angle,lamp.rotation,lamp.position.x,lamp.position.y].every(Number.isFinite)||o.radius<=0||lamp.radius<=0||o.angle<=0||o.angle>360||lamp.angle<=0||lamp.angle>360||dist(o.position,lamp.position)>=o.radius+lamp.radius)continue;
  const bright=Math.max(0,Math.min(lamp.bright,lamp.radius)),local:CoverageDisk[]=[];
  for(const position of coverageCandidates(o,lamp)){
   const d=dist(lamp.position,position);
   let radius=Math.min(o.radius-dist(o.position,position),lamp.radius-d,coneClearance(position,o),coneClearance(position,lamp));
   if(radius<=.5)continue;
   radius=clearance(o.zIndex,o.position,position,radius);
   if(radius<=.5)continue;
   radius=clearance(o.zIndex,lamp.position,position,radius);
   // Subpixel inward margin, never expand past a validated boundary.
   radius=Math.floor((radius-.25)*10)/10;
   if(radius<=.5)continue;
   const add=(r:number,band:LitDisk["band"])=>{
    if(r<=.5)return;
    const key=JSON.stringify([position.x,position.y,r,band,o.zIndex]);
    if(seen.has(key))return;
    local.push({position,radius:r,band,observer:o,lamp,probes:probeOffsets.map(v=>({x:position.x+v.x*r,y:position.y+v.y*r})),uncovered:511,brightUncovered:band==="bright"?511:0});
   };
   add(radius,d+radius<=bright?"bright":"dim");
   if(bright>d&&d+radius>bright)add(Math.floor((bright-d-.25)*10)/10,"bright");
  }
  // Prefer broad circles but keep spatially diverse edge candidates.
  local.sort((a,b)=>b.radius-a.radius);
  const kept:CoverageDisk[]=[];
  for(const c of local){
   if(kept.some(k=>k.band===c.band&&dist(k.position,c.position)+c.radius<=k.radius+.01))continue;
   const key=JSON.stringify([c.position.x,c.position.y,c.radius,c.band,o.zIndex]);
   if(seen.has(key))continue;
   seen.add(key);kept.push(c);pool.push(c);
   if(kept.length>=20)break;
  }
 }
 const result:NativePlayerPlan[]=[];
 for(let round=0;round<budget;round++){
  let best:CoverageDisk|undefined,score=0;
  for(const c of pool){
   const value=c.radius*c.radius*(countBits(c.uncovered)+.22*countBits(c.brightUncovered));
   if(value>score){best=c;score=value;}
  }
  if(!best||score<=0)break;
  const {observer:o,lamp,position,radius,band}=best;
  result.push({...o,position,radius,band,fixed:true,angle:360,rotation:0,...nativeVisionEdges(360,"patch"),falloff:.035,lightType:"AUXILIARY",render:"color",signature:JSON.stringify(["fixed-lit",o.tokenId,lamp.id,band,position,radius,o.zIndex])});
  for(const c of pool){
   if(c.observer.zIndex!==o.zIndex||dist(c.position,position)>radius+c.radius)continue;
   for(let i=0;i<c.probes.length;i++)if(dist(c.probes[i],position)<=radius*.965){
    c.uncovered&=~(1<<i);
    if(band==="bright")c.brightUncovered&=~(1<<i);
   }
  }
  best.uncovered=best.brightUncovered=0;
 }
 return result;
}
