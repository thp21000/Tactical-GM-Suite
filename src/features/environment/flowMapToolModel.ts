import {MAX_FLOW_SEGMENTS,parseFlowPath,type FlowPath} from "./fluidFlowModel.ts";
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
