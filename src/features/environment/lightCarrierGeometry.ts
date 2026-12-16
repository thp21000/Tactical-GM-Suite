import {carrierShapeOf,OUTLINE_CORNERS} from "./vendor/tempest/carrier-shape.ts";
import type {LightPoint} from "./lightModel.ts";
export const MAX_EMITTER_EXTENT=100000;
const finite=(n:unknown):n is number=>typeof n==="number"&&Number.isFinite(n);
const tenth=(n:number)=>Math.round(n*10)/10;
export type ShapeEmitter={points:number[];radius:number};
export function shapeEmitter(item:{type:string}):ShapeEmitter|null{
 if(item.type!=="SHAPE")return null;
 const x=item as {type:string;width?:number;height?:number;scale?:LightPoint};
 if(!finite(x.width)||!finite(x.height)||!x.scale||!finite(x.scale.x)||!finite(x.scale.y))return null;
 // Mirrored triangular shapes would need an asymmetric transform. Reject them rather than use a wrong contour.
 if(x.scale.x<=0||x.scale.y<=0)return null;
 const s=carrierShapeOf(item);if(!s||!finite(s.halfWidth)||!finite(s.halfHeight)||s.halfWidth<.1||s.halfHeight<.1||s.halfWidth>MAX_EMITTER_EXTENT||s.halfHeight>MAX_EMITTER_EXTENT)return null;
 const corners=s.outline==="ellipse"?Array.from({length:24},(_,i)=>({x:Math.cos(i*Math.PI/12),y:Math.sin(i*Math.PI/12)})):OUTLINE_CORNERS[s.outline];
 const points=corners.flatMap(p=>[tenth(p.x*s.halfWidth),tenth(p.y*s.halfHeight)]);
 if(new Set(corners.map((_,i)=>points.slice(i*2,i*2+2).join(","))).size!==corners.length)return null;
 return {points,radius:Math.hypot(s.halfWidth,s.halfHeight)};
}
export function emitterDistance(emitter:ShapeEmitter,delta:LightPoint,rotation:number){
 const a=rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a),x=delta.x*c+delta.y*s,y=-delta.x*s+delta.y*c,p=emitter.points;
 let inside=false,best=Infinity;
 for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
  const ax=p[j],ay=p[j+1],bx=p[i],by=p[i+1],dx=bx-ax,dy=by-ay,len=dx*dx+dy*dy;
  const t=len?Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/len)):0;
  best=Math.min(best,Math.hypot(x-ax-t*dx,y-ay-t*dy));
  if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
 }
 return inside?0:best;
}
