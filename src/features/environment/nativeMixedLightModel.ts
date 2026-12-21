import type {ArchitectureScene,WallPoint} from "./architectureModel.ts";
import {elevationOf} from "./architectureElevationModel.ts";
import type {NativeEmitterPlan} from "./nativeEmitterModel.ts";
import type {NativePlayerPlan} from "./nativePlayerVisionModel.ts";
export const MAX_LIT_PATCHES=8;
const dist=(a:WallPoint,b:WallPoint)=>Math.hypot(a.x-b.x,a.y-b.y);
const cross=(a:WallPoint,b:WallPoint,c:WallPoint)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
function pointSegment(p:WallPoint,a:WallPoint,b:WallPoint){
 const dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy;
 const t=l?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/l)):0;
 return dist(p,{x:a.x+t*dx,y:a.y+t*dy});
}
function segmentDistance(a:WallPoint,b:WallPoint,c:WallPoint,d:WallPoint){
 const ab1=cross(a,b,c),ab2=cross(a,b,d),cd1=cross(c,d,a),cd2=cross(c,d,b);
 if((ab1===0||ab2===0||Math.sign(ab1)!==Math.sign(ab2))&&(cd1===0||cd2===0||Math.sign(cd1)!==Math.sign(cd2))&&Math.max(a.x,b.x)>=Math.min(c.x,d.x)&&Math.max(c.x,d.x)>=Math.min(a.x,b.x)&&Math.max(a.y,b.y)>=Math.min(c.y,d.y)&&Math.max(c.y,d.y)>=Math.min(a.y,b.y))return 0;
 return Math.min(pointSegment(a,c,d),pointSegment(b,c,d),pointSegment(c,a,b),pointSegment(d,a,b));
}
function coneClearance(p:WallPoint,observer:NativePlayerPlan){
 if(observer.angle>=360)return Infinity;
 const d=dist(p,observer.position);if(d===0)return 0;
 const radians=observer.rotation*Math.PI/180;
 const dot=((p.x-observer.position.x)*Math.sin(radians)-(p.y-observer.position.y)*Math.cos(radians))/d;
 const remaining=observer.angle*Math.PI/360-Math.acos(Math.max(-1,Math.min(1,dot)));
 return remaining<=0?0:d*Math.sin(Math.min(Math.PI/2,remaining));
}
function segmentsAt(state:ArchitectureScene,elevation:number){
 return state.paths.filter(p=>p.enabled&&!p.open&&p.kind!=="window"&&elevationOf(p)>=elevation).flatMap(p=>p.points.slice(1).map((b,i)=>({a:p.points[i],b})).concat(p.closed?[{a:p.points[p.points.length-1],b:p.points[0]}]:[]));
}
// For a candidate disk, all rays from the observer/emitter to points in the
// disk lie inside the respective centre-line capsule. Clearance from every
// wall therefore conservatively bounds the disk. One-sided walls count on
// both sides here. Never use a remote emitter itself as an unbounded revealer.
export function planFixedLitPatches(observers:readonly NativePlayerPlan[],emitters:readonly NativeEmitterPlan[],state:ArchitectureScene):NativePlayerPlan[]{
 if(!state.native||!state.playerVision||!state.nativeLighting||state.magicalDarkness)return [];
 const patches:NativePlayerPlan[]=[];
 for(const o of observers){
  const walls=segmentsAt(state,o.zIndex);
  for(const lamp of emitters){
   if(lamp.tokenId||lamp.angle!==360||lamp.zIndex!==o.zIndex)continue;
   const d=dist(o.position,lamp.position);if(d>=o.radius+lamp.radius)continue;
   let best:{position:WallPoint;radius:number}|undefined;
   // Sample along the line through both centres, including the intersection's
   // midpoint. Approximation deliberately under-reveals near corners.
   const lo=Math.max(0,d-lamp.radius),hi=Math.min(d,o.radius);
   if(hi<lo)continue;
   for(const t of [0,.25,.5,.75,1]){
    const along=lo+(hi-lo)*t;
    const position=d?{x:o.position.x+(lamp.position.x-o.position.x)*along/d,y:o.position.y+(lamp.position.y-o.position.y)*along/d}:{...lamp.position};
    let radius=Math.min(o.radius-dist(o.position,position),lamp.radius-dist(lamp.position,position),coneClearance(position,o));
    if(radius<=2)continue;
    for(const w of walls){
     radius=Math.min(radius,segmentDistance(o.position,position,w.a,w.b),segmentDistance(lamp.position,position,w.a,w.b));
     if(radius<=2)break;
    }
    radius=Math.floor(radius-2);
    if(radius>0&&(!best||radius>best.radius))best={position,radius};
   }
   if(!best)continue;
   const signature=JSON.stringify(["fixed-lit",o.tokenId,lamp.id,best.position,best.radius,o.zIndex]);
   patches.push({...o,...best,fixed:true,angle:360,rotation:0,lightType:"AUXILIARY",render:"color",signature});
   if(patches.length>=MAX_LIT_PATCHES)return patches;
  }
 }
 return patches;
}
