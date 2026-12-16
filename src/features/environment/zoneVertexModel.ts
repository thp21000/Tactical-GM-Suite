import {MAX_VERTICES,parseZoneShape,zoneOperations,type EnvironmentZone,type ZonePoint,type ZoneShape} from "./zoneModel.ts";
export type PolygonRef={zone:EnvironmentZone;operation:number;points:number[]};
export type VertexHit={polygon:PolygonRef;index:number;point:ZonePoint;kind:"vertex"|"edge";distance:number};
const at=(p:number[],i:number):ZonePoint=>({x:p[i*2],y:p[i*2+1]});
export function editablePolygons(zone:EnvironmentZone|undefined):PolygonRef[]{
 return zone?zoneOperations(zone).flatMap((op,operation)=>op.shape.k==="poly"?[{zone,operation,points:op.shape.p}]:[]):[];
}
export function midpoints(points:number[]){
 return Array.from({length:points.length/2},(_,i)=>{const a=at(points,i),b=at(points,(i+1)%(points.length/2));return {x:(a.x+b.x)/2,y:(a.y+b.y)/2};});
}
export function hitPolygon(polygons:PolygonRef[],point:ZonePoint,tolerance:number):VertexHit|null{
 if(!Number.isFinite(point.x)||!Number.isFinite(point.y)||!Number.isFinite(tolerance)||tolerance<=0)return null;
 let vertex:VertexHit|null=null,edge:VertexHit|null=null;
 for(const polygon of polygons){
  const n=polygon.points.length/2;
  for(let i=0;i<n;i++){
   const a=at(polygon.points,i),b=at(polygon.points,(i+1)%n),distance=Math.hypot(point.x-a.x,point.y-a.y);
   if(distance<=tolerance&&(!vertex||distance<vertex.distance))vertex={polygon,index:i,point:a,kind:"vertex",distance};
   const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;if(!len)continue;
   const t=Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy)/len)),p={x:a.x+t*dx,y:a.y+t*dy},d=Math.hypot(point.x-p.x,point.y-p.y);
   if(d<=tolerance&&(!edge||d<edge.distance))edge={polygon,index:i,point:p,kind:"edge",distance:d};
  }
 }
 return vertex??edge;
}
export function insertZoneVertex(points:number[],edge:number,p:ZonePoint):number[]|null{
 if(points.length/2>=MAX_VERTICES||!Number.isInteger(edge)||edge<0||edge>=points.length/2)return null;
 const next=[...points];next.splice((edge+1)*2,0,p.x,p.y);return next;
}
export function moveZoneVertex(points:number[],index:number,p:ZonePoint):number[]|null{
 if(!Number.isInteger(index)||index<0||index>=points.length/2||!Number.isFinite(p.x)||!Number.isFinite(p.y))return null;
 const next=[...points];next[index*2]=p.x;next[index*2+1]=p.y;return next;
}
export function removeZoneVertex(points:number[],index:number):number[]|null{
 if(points.length<=6||!Number.isInteger(index)||index<0||index>=points.length/2)return null;
 const next=[...points];next.splice(index*2,2);return next;
}
export const validatePolygon=(points:number[]):ZoneShape|null=>parseZoneShape({k:"poly",p:points});
