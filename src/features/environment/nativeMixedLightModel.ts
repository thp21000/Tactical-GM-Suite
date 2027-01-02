import {rayBounds,mayConstrain} from "./nativeVisionBounds.ts";
import {obstacleSight,type ArchitectureScene,type WallPoint} from "./architectureModel.ts";
import {elevationOf} from "./architectureElevationModel.ts";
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

// Keep the shared limits in the lightweight geometry module for diagnostics.
export const MAX_CONTINUOUS_LIT_PATCHES=32;
