import type {ResolvedLight,LightPoint} from "./lightModel.ts";
type LightEnvelope=Pick<ResolvedLight,"position"|"outer"|"lineHalfLength"|"areaRadius"|"emitter">;
// Broad phase is deliberately conservative, independent of direction or
// animation. The maximum reach of a moving beam/spot is its outer radius.
// A line, disk or polygon expands that circle by its maximum extent.
// A one-world-pixel margin covers shader/coordinate rounding.
export function polygonCullExtent(emitter:LightEnvelope["emitter"]){
 if(!emitter)return 0;
 let extent=emitter.radius;
 for(let i=0;i<emitter.points.length;i+=2)extent=Math.max(extent,Math.hypot(emitter.points[i],emitter.points[i+1]));
 return extent;
}
export function lightCullRadius(l:LightEnvelope){
 return l.outer+(l.lineHalfLength??0)+(l.areaRadius??0)+polygonCullExtent(l.emitter)+1;
}
export function lightMayReachPixel(l:LightEnvelope,p:LightPoint){
 const r=lightCullRadius(l),x=p.x-l.position.x,y=p.y-l.position.y;
 // Unknown bounds fail open. No source is suppressed on invalid input.
 if(![r,x,y].every(Number.isFinite)||r<=0)return true;
 return Math.abs(x)<=r&&Math.abs(y)<=r&&x*x+y*y<=r*r;
}
export const LIGHT_SPATIAL_CULL_SHADER=`
bool lightMayReachPixel(vec2 p,vec2 center,float radius){
 if(!(radius>0.0))return true;
 vec2 d=p-center;
 // Reject before polygon SDFs, animation, wall rays, color mixing or FX.
 if(max(abs(d.x),abs(d.y))>radius)return false;
 return dot(d,d)<=radius*radius;
}
`;
