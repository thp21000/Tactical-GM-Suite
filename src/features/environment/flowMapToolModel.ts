import {MAX_FLOW_SEGMENTS,parseFlowPath,flowSegments,reverseFlow,flowWidthAt,flowVertexWidths,setFlowVertexWidth,type FlowPath} from "./fluidFlowModel.ts";
import {MAX_FLOW_BRANCHES,MAX_BRANCH_SEGMENTS,MAX_NETWORK_SEGMENTS,nearestFlowPoint,parseFlowBranches,connectBranch,rebaseBranches,detachBranch} from "./fluidNetworkModel.ts";
import {supportsFlow} from "./environmentFxModel.ts";
import {containsZone,parseZones,type EnvironmentZone,type ZoneScene,type ZonePoint} from "./zoneModel.ts";
export function canDrawFlow(zone:EnvironmentZone|undefined){
 return !!zone?.enabled&&!!zone.fx&&supportsFlow(zone.fx.fluid);
}
export function appendFlowPoint(points:readonly ZonePoint[],point:ZonePoint):ZonePoint[]|null{
 if(points.length>=MAX_FLOW_SEGMENTS+1||!Number.isFinite(point.x)||!Number.isFinite(point.y)||Math.abs(point.x)>1000000||Math.abs(point.y)>1000000)return null;
 const p={x:Math.round(point.x*10)/10,y:Math.round(point.y*10)/10},last=points[points.length-1];
 if(last&&Math.hypot(p.x-last.x,p.y-last.y)<.1-1e-8)return null;
 return [...points,p];
}
export function mapFlowPath(zone:EnvironmentZone,points:readonly ZonePoint[]):FlowPath|null{
 if(!canDrawFlow(zone)||points.length<2||points.length>MAX_FLOW_SEGMENTS+1)return null;
 const path=parseFlowPath({p:points.flatMap(p=>[p.x,p.y]),speeds:Array(points.length-1).fill(100)});
 if(!path)return null;
 for(let i=0;i<path.p.length;i+=2)if(!containsZone(zone,{x:path.p[i],y:path.p[i+1]}))return null;
 return path;
}
export function writeMapFlow(state:ZoneScene,expected:EnvironmentZone,points:readonly ZonePoint[],replace:boolean):ZoneScene|null{
 const zone=state.zones.find(z=>z.id===expected.id);
 if(!zone?.fx||JSON.stringify(zone)!==JSON.stringify(expected)||zone.fx.flow&&!replace)return null;
 const flow=mapFlowPath(zone,points);if(!flow)return null;
 const change=changeMainFlow(zone,flow);if(!change)return null;
 const next=parseZones({...state,zones:state.zones.map(z=>z.id===zone.id?{...z,fx:{...zone.fx,...change}}:z)});
 return next.zones.length===state.zones.length?next:null;
}

export type FlowHandle={kind:"vertex"|"segment";index:number;point:ZonePoint};
export function editableFlow(zone:EnvironmentZone|undefined):FlowPath|undefined{
 return canDrawFlow(zone)?zone?.fx?.flow:undefined;
}
export function flowHandles(path:FlowPath):FlowHandle[]{
 const vertices=Array.from({length:path.p.length/2},(_,index)=>({kind:"vertex" as const,index,point:{x:path.p[2*index],y:path.p[2*index+1]}}));
 return [...vertices,...flowSegments(path).map(({a,b},index)=>({kind:"segment" as const,index,point:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}}))];
}
export function hitFlowHandle(path:FlowPath,point:ZonePoint,tolerance:number):FlowHandle|null{
 if(!Number.isFinite(tolerance)||tolerance<=0)return null;
 let best:FlowHandle|null=null,distance=tolerance;
 for(const h of flowHandles(path)){const d=Math.hypot(point.x-h.point.x,point.y-h.point.y);if(d<=distance&&(!best||d<distance)){best=h;distance=d;}}
 return best;
}
export function validateEditedFlow(zone:EnvironmentZone,path:FlowPath):FlowPath|null{
 if(!canDrawFlow(zone))return null;
 const parsed=parseFlowPath(path);if(!parsed)return null;
 for(let i=0;i<parsed.p.length;i+=2)if(!containsZone(zone,{x:parsed.p[i],y:parsed.p[i+1]}))return null;
 return parsed;
}
export function moveFlowVertex(zone:EnvironmentZone,path:FlowPath,index:number,point:ZonePoint):FlowPath|null{
 if(!Number.isInteger(index)||index<0||index>=path.p.length/2)return null;
 const p=[...path.p];p[index*2]=point.x;p[index*2+1]=point.y;
 return validateEditedFlow(zone,{...path,p});
}
export function insertFlowVertex(zone:EnvironmentZone,path:FlowPath,index:number,point:ZonePoint):FlowPath|null{
 if(path.speeds.length>=MAX_FLOW_SEGMENTS||!Number.isInteger(index)||index<0||index>=path.speeds.length)return null;
 const p=[...path.p],speeds=[...path.speeds];p.splice((index+1)*2,0,point.x,point.y);speeds.splice(index,1,speeds[index],speeds[index]);
 const widths=path.widths?flowVertexWidths(path):undefined;
 if(widths){const s=flowSegments(path)[index],t=((point.x-s.a.x)*(s.b.x-s.a.x)+(point.y-s.a.y)*(s.b.y-s.a.y))/(s.length*s.length);widths.splice(index+1,0,Math.round(100*flowWidthAt(path,index,t)));}
 return validateEditedFlow(zone,{...path,p,speeds,widths});
}
export function removeFlowVertex(zone:EnvironmentZone,path:FlowPath,index:number):FlowPath|null{
 if(path.speeds.length<=1||!Number.isInteger(index)||index<0||index>=path.p.length/2)return null;
 if(path.junction&&(path.junction.end==="start"?index===0:index===path.p.length/2-1))return null;
 const p=[...path.p],speeds=[...path.speeds],widths=path.widths?[...path.widths]:undefined;p.splice(index*2,2);widths?.splice(index,1);
 if(index===0)speeds.shift();else if(index===path.p.length/2-1)speeds.pop();
 else{
  // Merge using original segment lengths, retaining unaffected speeds.
  const segments=flowSegments(path),a=segments[index-1],b=segments[index];
  speeds.splice(index-1,2,Math.round((a.speed*a.length+b.speed*b.length)/(a.length+b.length)));
 }
 return validateEditedFlow(zone,{...path,p,speeds,widths});
}
export function adjustFlowSpeed(zone:EnvironmentZone,path:FlowPath,index:number,delta:number):FlowPath|null{
 if(!Number.isInteger(index)||index<0||index>=path.speeds.length||!Number.isInteger(delta))return null;
 return validateEditedFlow(zone,{...path,speeds:path.speeds.map((s,i)=>i===index?Math.max(25,Math.min(200,s+delta)):s)});
}
// Resolve all linked endpoints as one change, rejecting invalid geometry or
// network limits rather than silently disconnecting a branch.
export function changeMainFlow(zone:EnvironmentZone,flow:FlowPath,reverse=false):{flow:FlowPath;branches:FlowPath[]|undefined}|null{
 const parsed=validateEditedFlow(zone,flow);if(!parsed||parsed.junction)return null;
 const branches=zone.fx?.branches;
 if(!branches?.length)return {flow:parsed,branches:undefined};
 const next=rebaseBranches(parsed,branches,reverse);if(!next)return null;
 for(const b of next)if(b.junction){
  const i=b.junction.end==="start"?0:b.p.length-2;
  if(!containsZone(zone,{x:b.p[i],y:b.p[i+1]}))return null;
 }
 return {flow:parsed,branches:next};
}
export function editMapFlow(state:ZoneScene,expected:EnvironmentZone,path:FlowPath,reverse=false):ZoneScene|null{
 const zone=state.zones.find(z=>z.id===expected.id);
 if(!zone?.fx||!editableFlow(zone)||JSON.stringify(zone)!==JSON.stringify(expected))return null;
 const change=changeMainFlow(zone,path,reverse);if(!change)return null;
 const next=parseZones({...state,zones:state.zones.map(z=>z.id===zone.id?{...z,fx:{...zone.fx,...change}}:z)});
 return next.zones.length===state.zones.length?next:null;
}


// Additional paths share the existing scene quota and optimistic write guard.
export function editableBranches(zone:EnvironmentZone|undefined):FlowPath[]{
 return editableFlow(zone)?zone?.fx?.branches??[]:[];
}
export function branchPointLimit(zone:EnvironmentZone|undefined){
 const main=editableFlow(zone),branches=editableBranches(zone);
 if(!main||branches.length>=MAX_FLOW_BRANCHES)return 0;
 const remaining=Math.min(MAX_BRANCH_SEGMENTS,MAX_NETWORK_SEGMENTS-main.speeds.length-branches.reduce((n,b)=>n+b.speeds.length,0));
 return remaining>0?remaining+1:0;
}
export function snapBranchPoint(zone:EnvironmentZone,point:ZonePoint):ZonePoint|null{
 const main=editableFlow(zone);if(!main||![point.x,point.y].every(Number.isFinite))return null;
 const q=nearestFlowPoint(main,point);if(!q)return null;
 const p={x:Math.round(q.x*10)/10,y:Math.round(q.y*10)/10};
 return containsZone(zone,p)?p:null;
}
export function mapBranchPath(zone:EnvironmentZone,points:readonly ZonePoint[],incoming:boolean):FlowPath|null{
 const limit=branchPointLimit(zone);
 if(points.length<2||points.length>limit)return null;
 const snap=snapBranchPoint(zone,points[0]);if(!snap)return null;
 const path=mapFlowPath(zone,[snap,...points.slice(1)]);if(!path)return null;
 const main=editableFlow(zone);if(!main)return null;
 return connectBranch(main,incoming?reverseFlow(path):path,incoming?"end":"start",snap);
}
function replaceMapBranches(state:ZoneScene,expected:EnvironmentZone,branches:FlowPath[]):ZoneScene|null{
 const zone=state.zones.find(z=>z.id===expected.id);
 if(!zone?.fx||!editableFlow(zone)||JSON.stringify(zone)!==JSON.stringify(expected))return null;
 const value=parseFlowBranches(branches,zone.fx.flow);if(!value)return null;
 const next=parseZones({...state,zones:state.zones.map(z=>z.id===zone.id?{...z,fx:{...zone.fx,branches:value.length?value:undefined}}:z)});
 return next.zones.length===state.zones.length?next:null;
}
export function appendMapBranch(state:ZoneScene,expected:EnvironmentZone,points:readonly ZonePoint[],incoming:boolean):ZoneScene|null{
 const path=mapBranchPath(expected,points,incoming);if(!path)return null;
 return replaceMapBranches(state,expected,[...editableBranches(expected),path]);
}
export function editMapBranch(state:ZoneScene,expected:EnvironmentZone,index:number,path:FlowPath|null):ZoneScene|null{
 const branches=editableBranches(expected);
 if(!Number.isInteger(index)||index<0||index>=branches.length)return null;
 if(path){const parsed=validateEditedFlow(expected,path);if(!parsed)return null;return replaceMapBranches(state,expected,branches.map((b,i)=>i===index?parsed:b));}
 return replaceMapBranches(state,expected,branches.filter((_,i)=>i!==index));
}
export function reconnectBranchEndpoint(zone:EnvironmentZone,path:FlowPath,index:number):FlowPath|null{
 if(index!==0&&index!==path.p.length/2-1)return null;
 const main=editableFlow(zone);if(!main)return null;
 const linked=connectBranch(main,path,index===0?"start":"end");
 return linked?validateEditedFlow(zone,linked):null;
}
export function moveBranchVertex(zone:EnvironmentZone,path:FlowPath,index:number,point:ZonePoint):FlowPath|null{
 if(!path.junction||(path.junction.end==="start"?index!==0:index!==path.p.length/2-1))return moveFlowVertex(zone,path,index,point);
 const main=editableFlow(zone);if(!main)return null;
 const linked=connectBranch(main,path,path.junction.end,point);
 return linked?validateEditedFlow(zone,linked):null;
}
export function disconnectBranchEndpoint(path:FlowPath,index:number):FlowPath|null{
 if(!path.junction||(path.junction.end==="start"?index!==0:index!==path.p.length/2-1))return null;
 return detachBranch(path);
}
export type BranchFlowHandle=FlowHandle&{pathIndex:number};
export function hitNetworkHandle(paths:readonly FlowPath[],point:ZonePoint,tolerance:number):BranchFlowHandle|null{
 if(!Number.isFinite(tolerance)||tolerance<=0)return null;
 let best:BranchFlowHandle|null=null,distance=tolerance;
 for(let i=0;i<paths.length;i++){
  const h=hitFlowHandle(paths[i],point,tolerance);
  if(!h)continue;const d=Math.hypot(point.x-h.point.x,point.y-h.point.y);
  if(d<=distance&&(!best||d<distance)){best={...h,pathIndex:i};distance=d;}
 }
 return best;
}

export function adjustFlowWidth(zone:EnvironmentZone,path:FlowPath,index:number,delta:number):FlowPath|null{
 if(!Number.isInteger(index)||index<0||index>=path.p.length/2||!Number.isInteger(delta))return null;
 const next=setFlowVertexWidth(path,index,(path.widths?.[index]??100)+delta);
 return next?validateEditedFlow(zone,next):null;
}
