import type {LightPoint,LightWall,ResolvedLight} from "./lightModel.ts";
import {lightCullRadius} from "./lightSpatialCulling.ts";

const round=(v:number)=>Math.round(v*10)/10;
const sub=(a:LightPoint,b:LightPoint)=>({x:a.x-b.x,y:a.y-b.y});
const cross=(a:LightPoint,b:LightPoint)=>a.x*b.y-a.y*b.x;
const length=(a:LightPoint)=>Math.hypot(a.x,a.y);
type RelativeWall={a:LightPoint;b:LightPoint;s:LightPoint;det:number;wall:LightWall};
const relative=(p:LightPoint,wall:LightWall):RelativeWall=>{
 const a=sub({x:round(wall.a.x),y:round(wall.a.y)},p),b=sub({x:round(wall.b.x),y:round(wall.b.y)},p);
 const s=sub(b,a);return {a,b,s,det:cross(a,b),wall};
};
// A wall is redundant only when BOTH endpoints lie strictly inside the
// shadow wedge of a nearer wall, and behind that wall's supporting line.
// The wedge is convex, hence every point of the farther segment is hidden.
// Keep margins for rounded literals and the shader's ray t/det thresholds.
function fullyOccludes(near:RelativeWall,far:RelativeWall,reach:number){
 const {a,b,s,det}=near,span=length(s),sign=Math.sign(det);
 if(!sign||span<=.001||Math.abs(det)<=.001||near.wall.oneSided&&det<=0)return false;
 const margin=Math.max(.15,reach*.00002);
 if(Math.abs(det)/span<=margin)return false;
 return [far.a,far.b].every(v=>
  sign*cross(a,v)>margin*length(a)&&sign*cross(v,b)>margin*length(b)&&
  sign*cross(s,sub(v,a)) < -margin*span
 );
}
function wallKey(w:RelativeWall){
 return JSON.stringify([w.a.x,w.a.y,w.b.x,w.b.y,w.wall.oneSided]);
}
// Local graphic geometry only. Do not edit scene walls or native fog.
// For a disk, the nearest emitting point lies on the center-to-pixel ray;
// a hard intersection from that point implies a center intersection too.
// Linear/area-soft lights keep the original two-origin checks.
export function compactNativeHardWalls(l:ResolvedLight):ResolvedLight{
 if(!l.hardWallOnly||l.lineHalfLength!==undefined||l.wallUniformSlots!==undefined)return l;
 const reach=lightCullRadius(l),p=l.position;
 if(![reach,p.x,p.y].every(Number.isFinite)||reach<=0||l.segments.some(w=>![w.a.x,w.a.y,w.b.x,w.b.y].every(Number.isFinite)))return l;
 const seen=new Set<string>(),walls=l.segments.map(w=>relative(p,w)).filter(w=>{const key=wallKey(w);if(seen.has(key))return false;seen.add(key);return true;});
 // Keep a blocker only if no strictly closer segment hides it completely.
 // Strict depth means the relation is acyclic; removing several hidden
 // walls at once cannot remove the nearest blocking wall.
 const retained=walls.filter(w=>!walls.some(v=>v!==w&&fullyOccludes(v,w,reach))).map(w=>w.wall);
 return {...l,segments:retained,compactHardWalls:true};
}
