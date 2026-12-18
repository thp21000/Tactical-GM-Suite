import {parseFlowPath,flowSegments,flowSpeedEnds,smoothFlowSpeed,flowCoordinates,type FlowPath} from "./fluidFlowModel.ts";
import {flowTravelSegments,segmentTravel} from "./fluidHydrodynamics.ts";
export const MAX_FLOW_BRANCHES=2,MAX_BRANCH_SEGMENTS=4,MAX_NETWORK_SEGMENTS=12;
type Point={x:number;y:number};
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export function parseFlowBranches(raw:unknown,main:FlowPath|undefined):FlowPath[]|null{
 if(!main||!Array.isArray(raw)||raw.length>MAX_FLOW_BRANCHES)return null;
 const branches:FlowPath[]=[];
 for(const value of raw){
  const path=parseFlowPath(value);
  if(!path||path.speeds.length>MAX_BRANCH_SEGMENTS)return null;
  if([main,...branches].some(p=>JSON.stringify(p.p)===JSON.stringify(path.p)))return null;
  branches.push(path);
 }
 return main.speeds.length+branches.reduce((n,p)=>n+p.speeds.length,0)<=MAX_NETWORK_SEGMENTS?branches:null;
}
// Project onto the existing trunk; the diagram snaps new branch endpoints.
export function nearestFlowPoint(path:FlowPath,point:Point){
 const q=flowCoordinates(path,point);if(!q)return null;
 const s=flowSegments(path)[q.index],t=clamp((q.along-s.start)/s.length,0,1);
 return {x:s.a.x+(s.b.x-s.a.x)*t,y:s.a.y+(s.b.y-s.a.y)*t,distance:q.distance};
}
export function nearestNetworkPath(main:FlowPath|undefined,branches:readonly FlowPath[]|undefined,point:Point){
 let best=main,distance=main?flowCoordinates(main,point)?.distance??Infinity:Infinity;
 for(const path of branches??[]){const d=flowCoordinates(path,point)?.distance??Infinity;if(d<distance){best=path;distance=d;}}
 return best;
}
function pathLength(path:FlowPath,travel:boolean){
 if(travel){const segments=flowTravelSegments(path),s=segments[segments.length-1];return s?segmentTravel(s,1):0;}
 return flowSegments(path).reduce((n,s)=>n+s.length,0);
}
function coordinateOnTrunk(main:FlowPath,p:Point,travel:boolean){
 const q=flowCoordinates(main,p);
 if(!q)return {distance:Infinity,value:0};
 if(!travel)return {distance:q.distance,value:q.along};
 const s=flowSegments(main)[q.index],cost=flowTravelSegments(main)[q.index];
 return {distance:q.distance,value:segmentTravel(cost,clamp((q.along-s.start)/s.length,0,1))};
}
// Anchor a branch's longitudinal phase at the endpoint nearest the trunk.
// Coordinates are independent world paths, not a persistent graph link.
export function branchPhaseOffset(main:FlowPath,path:FlowPath,travel:boolean){
 const start=coordinateOnTrunk(main,{x:path.p[0],y:path.p[1]},travel);
 const end=coordinateOnTrunk(main,{x:path.p[path.p.length-2],y:path.p[path.p.length-1]},travel);
 return start.distance<=end.distance?start.value:end.value-pathLength(path,travel);
}
export function networkSegments(main:FlowPath,branches:readonly FlowPath[],travel:boolean){
 return [main,...branches].flatMap((path,i)=>{
  const origin=i===0?0:branchPhaseOffset(main,path,travel),costs=travel?flowTravelSegments(path):[];
  return flowSegments(path).map((s,j)=>({s,ends:flowSpeedEnds(path,j),cost:costs[j],origin,path,index:j}));
 });
}
// CPU reference: nearest segment at low, bounded smooth mixture otherwise.
export function networkCoordinates(main:FlowPath,branches:readonly FlowPath[],point:Point,unit:number,travel:boolean,low=false){
 if(![point.x,point.y,unit].every(Number.isFinite)||unit<=0)return null;
 const width=Math.max(1,unit*.5);
 const samples=networkSegments(main,branches,travel).map(({s,cost,origin,path,index})=>{
  const ux=(s.b.x-s.a.x)/s.length,uy=(s.b.y-s.a.y)/s.length,dx=point.x-s.a.x,dy=point.y-s.a.y;
  const raw=dx*ux+dy*uy,t=clamp(raw,0,s.length),bounded=clamp(raw,-width,s.length+width);
  return {distance:Math.hypot(dx-ux*t,dy-uy*t),along:origin+(low?s.start+t:cost?segmentTravel(cost,bounded/s.length):s.start+bounded),across:dy*ux-dx*uy,speed:smoothFlowSpeed(path,index,t/s.length)/100};
 });
 if(!samples.length)return null;
 const best=samples.reduce((a,b)=>a.distance<=b.distance?a:b);
 if(low)return {along:best.along,across:best.across,speed:best.speed};
 let total=0,along=0,across=0,speed=0;
 for(const s of samples){const w=1-smooth(0,width,s.distance-best.distance);total+=w;along+=w*s.along;across+=w*s.across;speed+=w*s.speed;}
 return {along:along/total,across:across/total,speed:speed/total};
}
