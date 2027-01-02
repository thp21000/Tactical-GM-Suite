import type {ArchitectureScene,WallPoint} from "./architectureModel.ts";
import {elevationOf} from "./architectureElevationModel.ts";
import {lightAnchorPosition,type LightScene} from "./lightModel.ts";
import type {EmitterCarrier} from "./nativeEmitterModel.ts";
import type {NativePlayerPlan} from "./nativePlayerVisionModel.ts";
import {segmentDistance} from "./nativeMixedLightModel.ts";

type Segment={a:WallPoint;b:WallPoint};
type RoomGeometry={walls:Segment[];portals:WallPoint[]};
const finite=(p:WallPoint)=>Number.isFinite(p.x)&&Number.isFinite(p.y);
const margin=.01;
// A room barrier is deliberately independent of the optical wall mode:
// a closed transparent window (or one-way wall) cannot grant a remote lamp
// its own fog-revealing source. Ordinary observer sight is unchanged.
function geometry(state:ArchitectureScene,floor:number):RoomGeometry{
 const walls:Segment[]=[],portals:WallPoint[]=[];
 for(const p of state.paths){
  if(!p.enabled||elevationOf(p)<floor)continue;
  if(p.open){
   if(p.kind==="door"||p.kind==="window"){
    const [a,b]=p.points;
    for(const t of [.25,.5,.75])portals.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
   }
   continue;
  }
  for(let i=1;i<p.points.length;i++)walls.push({a:p.points[i-1],b:p.points[i]});
  if(p.closed)walls.push({a:p.points[p.points.length-1],b:p.points[0]});
 }
 return {walls,portals};
}
function clear(a:WallPoint,b:WallPoint,walls:readonly Segment[]){
 if(!finite(a)||!finite(b))return false;
 const x=Math.min(a.x,b.x)-margin,y=Math.min(a.y,b.y)-margin,r=Math.max(a.x,b.x)+margin,d=Math.max(a.y,b.y)+margin;
 return !walls.some(w=>Math.max(w.a.x,w.b.x)>=x&&Math.min(w.a.x,w.b.x)<=r&&Math.max(w.a.y,w.b.y)>=y&&Math.min(w.a.y,w.b.y)<=d&&segmentDistance(a,b,w.a,w.b)<=margin);
}
// Bounded conservative connectivity through authored open doors/windows.
// Straight unobstructed paths always work. For a bent passage, use interior
// portal samples as waypoints. No guessed path through a wall or closed door.
// This is not a full room polygon reconstruction: ambiguous paths fail shut.
export const MAX_ROOM_PORTAL_CHECKS=4096;
export function createLightRoomGate(state:ArchitectureScene,observers:readonly Pick<NativePlayerPlan,"position"|"zIndex">[]){
 const floors=new Map<number,RoomGeometry>();
 const routes=new Map<string,boolean>();
 let remaining=MAX_ROOM_PORTAL_CHECKS;
 const floor=(z:number)=>{let g=floors.get(z);if(!g){g=geometry(state,z);floors.set(z,g);}return g;};
 const connection=(origin:WallPoint,target:WallPoint,z:number)=>{
  const {walls,portals}=floor(z);
  if(clear(origin,target,walls))return true;
  if(!portals.length||remaining<=0)return false;
  const key=JSON.stringify([z,origin.x,origin.y,target.x,target.y]);
  const cached=routes.get(key);if(cached!==undefined)return cached;
  const checks=(a:WallPoint,b:WallPoint)=>{if(remaining<=0)return false;remaining--;return clear(a,b,walls);};
  const reached=new Set<number>(),queue:WallPoint[]=[origin];
  // Explore nearer openings first; stable order is useful during token drag.
  const ordered=[...portals].sort((a,b)=>Math.hypot(a.x-target.x,a.y-target.y)-Math.hypot(b.x-target.x,b.y-target.y));
  for(let i=0;i<queue.length&&remaining>0;i++){
   const from=queue[i];
   if(i>0&&checks(from,target)){routes.set(key,true);return true;}
   for(let j=0;j<ordered.length&&remaining>0;j++){
    if(reached.has(j)||!checks(from,ordered[j]))continue;
    reached.add(j);queue.push(ordered[j]);
   }
  }
  routes.set(key,false);return false;
 };
 return (position:WallPoint,zIndex:number)=>finite(position)&&observers.some(o=>o.zIndex===zIndex&&connection(o.position,position,zIndex));
}
// Gate native fog sources only, before reserving slots or planning any
// mechanical light contribution. Saved light settings and graphics are not
// modified. A fixed lamp linked at a distance still uses its actual position.
export function roomConnectedLights(scene:LightScene,state:ArchitectureScene,observers:readonly Pick<NativePlayerPlan,"position"|"zIndex">[],carriers:readonly EmitterCarrier[]){
 const connected=createLightRoomGate(state,observers),byId=new Map(carriers.filter(c=>c.visible).map(c=>[c.id,c]));
 const blocked:string[]=[];
 const lights=scene.lights.filter(l=>{
  if(!l.enabled||l.intensity<=0)return false;
  const carrier=l.anchor.kind==="fixed"?undefined:byId.get(l.anchor.itemId);
  const position=lightAnchorPosition(l.anchor,carrier);
  if(position&&connected(position,carrier?elevationOf(carrier):0))return true;
  if(l.vision)blocked.push(l.id);
  return false;
 });
 return {scene:{...scene,lights},blocked};
}
