import {parseZone,parseZoneShape,parsePaintedShape,parseZones,type EnvironmentZone,type ZoneScene,type ZonePoint,type PaintedShape,type ZoneShape} from "./zoneModel.ts";
import {rotateFluidPolygon} from "./fluidPolygonModel.ts";
import {parseMapPose,parseZoneMapAnchor,type MapPose,type ZoneMapAnchor} from "./zoneMapAnchorModel.ts";
export type {MapPose} from "./zoneMapAnchorModel.ts";
type MapCandidate={id:string;type:string;layer:string;visible:boolean;position:ZonePoint;rotation:number;scale:ZonePoint};
const finite=(n:number)=>Number.isFinite(n);
export function mapPose(item:MapCandidate|undefined):MapPose|null{
 if(!item||item.type!=="IMAGE"||item.layer!=="MAP"||item.visible!==true||!item.id||!item.position||!item.scale)return null;
 if(![item.position.x,item.position.y,item.rotation,item.scale.x,item.scale.y].every(finite)||Math.abs(item.position.x)>1000000||Math.abs(item.position.y)>1000000||item.scale.x<=0||item.scale.y<=0)return null;
 return parseMapPose({id:item.id,position:item.position,rotation:item.rotation,scale:item.scale});
}
export function mapRelativeTransform(from:MapPose,to:MapPose){
 if(!parseMapPose(from)||!parseMapPose(to)||from.id!==to.id)return null;
 const x=to.scale.x/from.scale.x,y=to.scale.y/from.scale.y;
 if(!finite(x)||!finite(y)||x<.01||x>100||Math.abs(x-y)>1e-6*Math.max(x,y))return null;
 const degrees=((to.rotation-from.rotation)%360+360)%360,angle=degrees*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
 if(![degrees,c,s,from.position.x,from.position.y,to.position.x,to.position.y].every(finite))return null;
 const point=(p:ZonePoint)=>{const dx=(p.x-from.position.x)*x,dy=(p.y-from.position.y)*x;return {x:to.position.x+dx*c-dy*s,y:to.position.y+dx*s+dy*c};};
 return {point,ratio:x,degrees};
}
type Transform=NonNullable<ReturnType<typeof mapRelativeTransform>>;
function transformFlat(p:number[],t:Transform){const out:number[]=[];for(let i=0;i<p.length;i+=2){const q=t.point({x:p[i],y:p[i+1]});out.push(q.x,q.y);}return out;}
function shape(s:PaintedShape,t:Transform):PaintedShape|null{
 if(s.k==="circle")return parseZoneShape({k:"circle",...t.point(s),r:s.r*t.ratio});
 if(s.k==="brush")return parsePaintedShape({k:"brush",p:transformFlat(s.p,t),r:s.r*t.ratio});
 if(s.k==="poly")return parseZoneShape({k:"poly",p:transformFlat(s.p,t)});
 const p=transformFlat([s.x,s.y,s.x+s.w,s.y,s.x+s.w,s.y+s.h,s.x,s.y+s.h],t);
 if(Math.abs(Math.sin(t.degrees*Math.PI/90))<1e-8){
  const xs=p.filter((_,i)=>i%2===0),ys=p.filter((_,i)=>i%2===1),x=Math.min(...xs),y=Math.min(...ys);
  return parseZoneShape({k:"rect",x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y});
 }
 return parseZoneShape({k:"poly",p});
}
export function alignZoneToMap(zone:EnvironmentZone,from:MapPose,to:MapPose):EnvironmentZone|null{
 const t=mapRelativeTransform(from,to);if(!t)return null;
 if(t.degrees===0&&t.ratio===1&&from.position.x===to.position.x&&from.position.y===to.position.y)return parseZone(zone);
 const base=shape(zone.shape,t);if(!base||base.k==="brush")return null;
 const operations=[];
 for(const op of zone.operations??[]){
  const next=shape(op.shape,t);if(!next)return null;
  operations.push({...op,shape:next,...(op.feather!==undefined?{feather:op.feather*t.ratio}:{})});
 }
 const fx=zone.fx?{...zone.fx,direction:Math.round((zone.fx.direction+t.degrees)%360)%360,
  ...(zone.fx.flow?{flow:{...zone.fx.flow,p:transformFlat(zone.fx.flow.p,t)}}:{}),
  ...(zone.fx.branches?{branches:zone.fx.branches.map(b=>({...b,p:transformFlat(b.p,t)}))}:{}),
  ...(zone.fx.features?{features:zone.fx.features.map(f=>({...f,...t.point(f),r:f.r*t.ratio,...(f.polygon?{polygon:rotateFluidPolygon(f.polygon,t.degrees)}:{})}))}:{})}:undefined;
 return parseZone({...zone,shape:base as ZoneShape,operations,feather:zone.feather*t.ratio,fx});
}
export function alignMapZone(state:ZoneScene,reference:EnvironmentZone,expected:EnvironmentZone,from:MapPose,to:MapPose):ZoneScene|null{
 const current=state.zones.find(z=>z.id===expected.id);
 if(!current||current.mapAnchor||reference.id!==expected.id||JSON.stringify(current)!==JSON.stringify(expected))return null;
 const next=alignZoneToMap(reference,from,to);if(!next)return null;
 const result=parseZones({...state,zones:state.zones.map(z=>z.id===next.id?next:z)});
 return result.zones.length===state.zones.length?result:null;
}

function replaceAlignedZone(state:ZoneScene,zone:EnvironmentZone):ZoneScene|null{
 const result=parseZones({...state,zones:state.zones.map(z=>z.id===zone.id?zone:z)});
 return result.zones.length===state.zones.length?result:null;
}
export function setMapAnchor(state:ZoneScene,expected:EnvironmentZone,anchor:ZoneMapAnchor|null):ZoneScene|null{
 const current=state.zones.find(z=>z.id===expected.id);
 if(!current||JSON.stringify(current)!==JSON.stringify(expected))return null;
 const value=anchor?parseZoneMapAnchor(anchor):undefined;if(anchor&&!value)return null;
 return replaceAlignedZone(state,{...current,mapAnchor:value??undefined});
}
export type AnchorStatus="unbound"|"missing"|"unsupported"|"invalid"|"aligned"|"pending";
export function anchoredZoneResult(zone:EnvironmentZone,pose:MapPose|null):{status:AnchorStatus;zone:EnvironmentZone}{
 const anchor=zone.mapAnchor;if(!anchor)return {status:"unbound",zone};
 if(!pose||pose.id!==anchor.pose.id)return {status:"missing",zone};
 if(!mapRelativeTransform(anchor.pose,pose))return {status:"unsupported",zone};
 if(JSON.stringify(anchor.pose)===JSON.stringify(pose))return {status:"aligned",zone};
 const next=alignZoneToMap(zone,anchor.pose,pose);
 if(!next)return {status:"invalid",zone};
 return {status:"pending",zone:{...next,mapAnchor:{...anchor,pose}}};
}
export function syncAnchoredZone(state:ZoneScene,expected:EnvironmentZone,pose:MapPose|null):ZoneScene|null{
 const current=state.zones.find(z=>z.id===expected.id);
 if(!current||JSON.stringify(current)!==JSON.stringify(expected))return null;
 const next=anchoredZoneResult(current,pose);
 return next.status==="aligned"?state:next.status==="pending"?replaceAlignedZone(state,next.zone):null;
}
// Stable ordering and one bounded scene write for all valid owned anchors.
export function planAnchorSync(state:ZoneScene,owner:string,poses:ReadonlyMap<string,MapPose>){
 let next=state;
 for(const z of state.zones){
  if(!z.mapAnchor?.auto||z.mapAnchor.owner!==owner)continue;
  const updated=syncAnchoredZone(next,z,poses.get(z.mapAnchor.pose.id)??null);
  if(updated)next=updated;
 }
 return next;
}
export function anchorPoseSignature(ids:ReadonlySet<string>,poses:readonly MapPose[]){
 return JSON.stringify(poses.filter(p=>ids.has(p.id)).sort((a,b)=>a.id.localeCompare(b.id)));
}
