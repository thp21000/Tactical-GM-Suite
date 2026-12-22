import type {WallPoint} from "./architectureModel.ts";
import type {PaintedShape} from "./zoneModel.ts";
export type VisionBounds={minX:number;minY:number;maxX:number;maxY:number};
export function rayBounds(a:WallPoint,b:WallPoint):VisionBounds{
 return {minX:Math.min(a.x,b.x),minY:Math.min(a.y,b.y),maxX:Math.max(a.x,b.x),maxY:Math.max(a.y,b.y)};
}
export function shapeBounds(s:PaintedShape):VisionBounds{
 if(s.k==="circle")return {minX:s.x-s.r,minY:s.y-s.r,maxX:s.x+s.r,maxY:s.y+s.r};
 if(s.k==="rect")return rayBounds(s,{x:s.x+s.w,y:s.y+s.h});
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 for(let i=0;i<s.p.length;i+=2){minX=Math.min(minX,s.p[i]);maxX=Math.max(maxX,s.p[i]);minY=Math.min(minY,s.p[i+1]);maxY=Math.max(maxY,s.p[i+1]);}
 const r=s.k==="brush"?s.r:0;
 return {minX:minX-r,minY:minY-r,maxX:maxX+r,maxY:maxY+r};
}
// AABB separation is a lower bound, never a substitute for precise
// segment/shape clearance when an obstacle might constrain the result.
export function boundsDistance(a:VisionBounds,b:VisionBounds){
 const x=Math.max(0,a.minX-b.maxX,b.minX-a.maxX),y=Math.max(0,a.minY-b.maxY,b.minY-a.maxY);
 return Math.hypot(x,y);
}
export function mayConstrain(a:VisionBounds,b:VisionBounds,radius:number){
 const lower=boundsDistance(a,b);
 return !Number.isFinite(lower)||lower<=radius+1e-7;
}
