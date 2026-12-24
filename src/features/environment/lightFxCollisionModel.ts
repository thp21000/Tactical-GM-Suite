import {activeLightEffects,type LightFxKind} from "./lightFxModel.ts";
import {rayBlocked,type LightPoint,type LightWall,type ResolvedLight} from "./lightModel.ts";
// Limit duplicated analytic wall tests, not the existing hard light mask.
// Do not use partial wall sets for individual emitters. A source that
// exceeds this budget keeps the ordinary per-pixel light mask.
export const FX_COLLISION_WALL_LIMIT=24,FX_COLLISION_SOURCE_LIMIT=6;
const movingKinds:readonly LightFxKind[]=["embers","sparks","ash","enchantedDust","fireflies","pollen","beamDust","spores","smoke","necroticMist","mist","spectralVeil"];
export function fxTrajectoryKind(kind:LightFxKind){return movingKinds.includes(kind);}
export function fxCollisionSlots(sources:readonly Pick<ResolvedLight,"segments"|"fx"|"fxExtra">[]){
 let walls=FX_COLLISION_WALL_LIMIT,count=0;
 return sources.map((l,i)=>{
  if(!l.segments.length||l.segments.length>walls||count>=FX_COLLISION_SOURCE_LIMIT||!activeLightEffects(l).some(f=>fxTrajectoryKind(f.kind)))return -1;
  walls-=l.segments.length;count++;return i;
 });
}
export function fxWorldPoint(p:LightPoint,origin:LightPoint,axis:LightPoint,radius:number):LightPoint{
 return {x:origin.x+radius*(-axis.y*p.x+axis.x*p.y),y:origin.y+radius*(axis.x*p.x+axis.y*p.y)};
}
// CPU counterpart for the three conservative chord tests. A blocked
// trajectory or contribution is suppressed, not reflected or simulated.
export function fxTrajectoryBlocked(birth:LightPoint,mid:LightPoint,head:LightPoint,pixel:LightPoint,walls:readonly LightWall[]){
 return walls.some(w=>rayBlocked(birth,mid,w)||rayBlocked(mid,head,w)||rayBlocked(head,pixel,w));
}
export const FX_COLLISION_SHADER=`
vec2 fxWorldPoint(vec2 p,vec2 origin,vec2 axis,float radius){
 return origin+radius*(vec2(-axis.y,axis.x)*p.x+axis*p.y);
}
bool fxTrajectoryBlocked(float slot,vec2 birth,vec2 mid,vec2 head,vec2 pixel,vec2 origin,vec2 axis,float radius){
 if(slot<0.0)return false;
 vec2 a=fxWorldPoint(birth,origin,axis,radius);
 vec2 m=fxWorldPoint(mid,origin,axis,radius);
 vec2 h=fxWorldPoint(head,origin,axis,radius);
 vec2 p=fxWorldPoint(pixel,origin,axis,radius);
 return fxWallBlocked(slot,a,m)||fxWallBlocked(slot,m,h)||fxWallBlocked(slot,h,p);
}
`;
