import {flowSegments,flowWidthAt,setFlowVertexWidth,type FlowPath} from "./fluidFlowModel.ts";
import {hitNetworkHandle,type BranchFlowHandle} from "./flowMapToolModel.ts";
type Point={x:number;y:number};
export type WidthHandle={kind:"width";index:number;side:1|-1;point:Point;normal:Point};
export type NetworkEditorHandle=BranchFlowHandle|(WidthHandle&{pathIndex:number});
const normalize=(x:number,y:number,fallback:Point):Point=>{const n=Math.hypot(x,y);return n>1e-8?{x:x/n,y:y/n}:fallback;};
const validBase=(base:number)=>Number.isFinite(base)&&base>0;
// A symbolic guide, not a liquid mask or a world-space channel boundary.
// 56 screen pixels at 100% keeps even the 25% handle reachable.
export const widthGuideBase=(scale:number)=>Number.isFinite(scale)&&scale>0?56/Math.max(.01,scale):56;
function vertexNormals(path:FlowPath){
 const segments=flowSegments(path),normals=segments.map(s=>normalize(-(s.b.y-s.a.y),s.b.x-s.a.x,{x:0,y:1}));
 return Array.from({length:path.p.length/2},(_,i)=>{
  const a=normals[Math.max(0,i-1)],b=normals[Math.min(normals.length-1,i)];
  return normalize(a.x+b.x,a.y+b.y,b);
 });
}
export function widthHandles(path:FlowPath,base:number):WidthHandle[]{
 if(!validBase(base)||!path.speeds.length)return [];
 const normals=vertexNormals(path);
 return normals.flatMap((normal,index)=>{
  const half=base*(path.widths?.[index]??100)/100,x=path.p[2*index],y=path.p[2*index+1];
  return ([1,-1] as const).map(side=>({kind:"width" as const,index,side,normal,point:{x:x+normal.x*half*side,y:y+normal.y*half*side}}));
 });
}
// Sample the same smooth width profile as the shader. Interpolated unit
// normals join the two sides at bends without unbounded miter spikes.
export function widthGuide(path:FlowPath,base:number):{left:Point[];right:Point[];outline:Point[]}{
 const left:Point[]=[],right:Point[]=[];
 if(!validBase(base)||!path.speeds.length)return {left,right,outline:[]};
 const normals=vertexNormals(path);
 for(const [i,s] of flowSegments(path).entries()){
  const a=normals[i],b=normals[i+1],fallback=normalize(-(s.b.y-s.a.y),s.b.x-s.a.x,{x:0,y:1});
  for(let j=i?1:0;j<=8;j++){
   const t=j/8,n=normalize(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,fallback),half=base*flowWidthAt(path,i,t);
   const x=s.a.x+(s.b.x-s.a.x)*t,y=s.a.y+(s.b.y-s.a.y)*t;
   left.push({x:x+n.x*half,y:y+n.y*half});right.push({x:x-n.x*half,y:y-n.y*half});
  }
 }
 return {left,right,outline:[...left,...[...right].reverse()]};
}
// Existing center handles take precedence inside their hit radius. Otherwise
// choose the nearest side handle, deterministically on ties.
export function hitWidthEditorHandle(paths:readonly FlowPath[],point:Point,tolerance:number,base:number):NetworkEditorHandle|null{
 if(![point.x,point.y,tolerance].every(Number.isFinite)||tolerance<=0)return null;
 const center=hitNetworkHandle(paths,point,tolerance);
 if(center)return center;
 let best:NetworkEditorHandle|null=null,distance=tolerance;
 for(const [pathIndex,path] of paths.entries())for(const h of widthHandles(path,base)){
  const d=Math.hypot(point.x-h.point.x,point.y-h.point.y);
  if(d<=distance&&(!best||d<distance)){best={...h,pathIndex};distance=d;}
 }
 return best;
}
// Use signed projected drag delta relative to the original grab point, not
// absolute cursor distance: no initial jump, no movement along the tangent,
// no side flipping when the cursor crosses the center.
export function dragFlowWidth(path:FlowPath,handle:WidthHandle,base:number,start:Point,current:Point):FlowPath|null{
 if(!validBase(base)||![start.x,start.y,current.x,current.y,handle.normal.x,handle.normal.y].every(Number.isFinite))return null;
 const delta=((current.x-start.x)*handle.normal.x+(current.y-start.y)*handle.normal.y)*handle.side;
 return setFlowVertexWidth(path,handle.index,(path.widths?.[handle.index]??100)+delta/base*100);
}
