import type {LightPoint,LightWall} from "./lightModel.ts";
// Feather within the authorized cone: no vision outside the configured angle.
export function beamInnerAngle(angle:number){return angle>=360?360:Math.min(angle,Math.max(0,Math.round(angle*.72*100)/100));}
// Radial and angular feathering use the native fog renderer, not a second
// graphical mask. Never enlarge a range or soften wall collision geometry.
export const NATIVE_VISION_RANGE_MAX=6000;
export function nativeVisionEdges(angle:number,kind:"observer"|"light"|"patch"="light"){
 return {innerAngle:beamInnerAngle(angle),falloff:kind==="observer"?.14:kind==="patch"?.08:.18};
}
const distance=(p:LightPoint,a:LightPoint,b:LightPoint)=>{
 const dx=b.x-a.x,dy=b.y-a.y,n=dx*dx+dy*dy;
 const t=n?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/n)):0;
 return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
};
const cross=(a:LightPoint,b:LightPoint,c:LightPoint)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
function segmentClearance(a:LightPoint,b:LightPoint,c:LightPoint,d:LightPoint){
 const overlaps=(x:number,y:number,u:number,v:number)=>Math.max(Math.min(x,y),Math.min(u,v))<=Math.min(Math.max(x,y),Math.max(u,v));
 const x=cross(a,b,c),y=cross(a,b,d),u=cross(c,d,a),v=cross(c,d,b);
 if(overlaps(a.x,b.x,c.x,d.x)&&overlaps(a.y,b.y,c.y,d.y)&&(x===0||y===0||Math.sign(x)!==Math.sign(y))&&(u===0||v===0||Math.sign(u)!==Math.sign(v)))return 0;
 return Math.min(distance(a,c,d),distance(b,c,d),distance(c,a,b),distance(d,a,b));
}
// Every straight ray from the source to the target disk lies inside this
// capsule. Reject crossings and shrink the disk if a wall is near its path.
// Treat even one-sided walls as blockers for this remote visibility origin.
export function safeSearchSpotRadius(origin:LightPoint,center:LightPoint,radius:number,walls:readonly LightWall[]){
 let clearance=radius;
 for(const w of walls){
  clearance=Math.min(clearance,segmentClearance(origin,center,w.a,w.b)-.2);
  if(clearance<=0)return 0;
 }
 return Math.max(0,clearance);
}
