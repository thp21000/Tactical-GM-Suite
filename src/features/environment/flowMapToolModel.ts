import {MAX_FLOW_SEGMENTS,parseFlowPath,flowSegments,type FlowPath} from "./fluidFlowModel.ts";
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
 const next=parseZones({...state,zones:state.zones.map(z=>z.id===zone.id?{...z,fx:{...zone.fx,flow}}:z)});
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
 return validateEditedFlow(zone,{p,speeds:path.speeds});
}
export function insertFlowVertex(zone:EnvironmentZone,path:FlowPath,index:number,point:ZonePoint):FlowPath|null{
 if(path.speeds.length>=MAX_FLOW_SEGMENTS||!Number.isInteger(index)||index<0||index>=path.speeds.length)return null;
 const p=[...path.p],speeds=[...path.speeds];p.splice((index+1)*2,0,point.x,point.y);speeds.splice(index,1,speeds[index],speeds[index]);
 return validateEditedFlow(zone,{p,speeds});
}
export function removeFlowVertex(zone:EnvironmentZone,path:FlowPath,index:number):FlowPath|null{
 if(path.speeds.length<=1||!Number.isInteger(index)||index<0||index>=path.p.length/2)return null;
 const p=[...path.p],speeds=[...path.speeds];p.splice(index*2,2);
 if(index===0)speeds.shift();else if(index===path.p.length/2-1)speeds.pop();
 else{
  // Merge using original segment lengths, retaining unaffected speeds.
  const segments=flowSegments(path),a=segments[index-1],b=segments[index];
  speeds.splice(index-1,2,Math.round((a.speed*a.length+b.speed*b.length)/(a.length+b.length)));
 }
 return validateEditedFlow(zone,{p,speeds});
}
export function adjustFlowSpeed(zone:EnvironmentZone,path:FlowPath,index:number,delta:number):FlowPath|null{
 if(!Number.isInteger(index)||index<0||index>=path.speeds.length||!Number.isInteger(delta))return null;
 return validateEditedFlow(zone,{p:path.p,speeds:path.speeds.map((s,i)=>i===index?Math.max(25,Math.min(200,s+delta)):s)});
}
export function editMapFlow(state:ZoneScene,expected:EnvironmentZone,path:FlowPath):ZoneScene|null{
 const zone=state.zones.find(z=>z.id===expected.id);
 if(!zone?.fx||!editableFlow(zone)||JSON.stringify(zone)!==JSON.stringify(expected))return null;
 const flow=validateEditedFlow(zone,path);if(!flow)return null;
 const next=parseZones({...state,zones:state.zones.map(z=>z.id===zone.id?{...z,fx:{...zone.fx,flow}}:z)});
 return next.zones.length===state.zones.length?next:null;
}
