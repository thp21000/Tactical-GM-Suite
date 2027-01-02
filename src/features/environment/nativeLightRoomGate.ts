import type {ArchitectureScene,WallPoint} from "./architectureModel.ts";
import {elevationOf} from "./architectureElevationModel.ts";
import {lightAnchorPosition,type LightScene} from "./lightModel.ts";
import type {EmitterCarrier} from "./nativeEmitterModel.ts";
import type {NativePlayerPlan} from "./nativePlayerVisionModel.ts";
import {segmentDistance} from "./nativeMixedLightModel.ts";

type Segment={a:WallPoint;b:WallPoint};
type Bounds={x:number;y:number;r:number;d:number};
type WallTree={bounds:Bounds;walls?:Segment[];left?:WallTree;right?:WallTree};
type RoomGeometry={tree:WallTree|null;portals:WallPoint[];walls:Segment[];corners?:WallPoint[]};
const finite=(p:WallPoint)=>Number.isFinite(p.x)&&Number.isFinite(p.y);
const margin=.1;
const tau=Math.PI*2;
const dist=(a:WallPoint,b:WallPoint)=>Math.hypot(a.x-b.x,a.y-b.y);
const bounds=(a:WallPoint,b:WallPoint):Bounds=>({x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),r:Math.max(a.x,b.x),d:Math.max(a.y,b.y)});
const intersects=(a:Bounds,b:Bounds)=>a.x<=b.r&&a.r>=b.x&&a.y<=b.d&&a.d>=b.y;
// Spatial tree skips irrelevant segments during repeated route tests.
// The exact segment-distance test remains the final authority.
function wallTree(walls:Segment[]):WallTree|null{
 if(!walls.length)return null;
 const b=walls.reduce((v,w)=>({x:Math.min(v.x,w.a.x,w.b.x),y:Math.min(v.y,w.a.y,w.b.y),r:Math.max(v.r,w.a.x,w.b.x),d:Math.max(v.d,w.a.y,w.b.y)}),{x:Infinity,y:Infinity,r:-Infinity,d:-Infinity});
 if(walls.length<=8)return {bounds:b,walls};
 const axis=b.r-b.x>=b.d-b.y?"x":"y";
 const sorted=[...walls].sort((a,b)=>a.a[axis]+a.b[axis]-b.a[axis]-b.b[axis]),mid=sorted.length>>1;
 return {bounds:b,left:wallTree(sorted.slice(0,mid))!,right:wallTree(sorted.slice(mid))!};
}
function blocked(a:WallPoint,b:WallPoint,q:Bounds,tree:WallTree|null|undefined):boolean{
 if(!tree||!intersects(q,tree.bounds))return false;
 if(tree.walls)return tree.walls.some(w=>intersects(q,bounds(w.a,w.b))&&segmentDistance(a,b,w.a,w.b)<=margin);
 return blocked(a,b,q,tree.left)||blocked(a,b,q,tree.right);
}
function clear(a:WallPoint,b:WallPoint,tree:WallTree|null){
 if(!finite(a)||!finite(b))return false;
 const q=bounds(a,b);
 return !blocked(a,b,{x:q.x-margin,y:q.y-margin,r:q.r+margin,d:q.d+margin},tree);
}
// Closed doors/windows remain barriers regardless of optical transparency.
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
 return {walls,portals,tree:wallTree(walls)};
}
// A room may be concave, contain a pillar, or bend around an internal wall.
// Build candidates in the free angular sectors of actual wall vertices.
// Every candidate and every connecting edge is checked against ALL walls,
// including closed openings; there is no teleport across a partition.
function cornerPoints(g:RoomGeometry){
 if(g.corners)return g.corners;
 const joints=new Map<string,{p:WallPoint;angles:number[]}>();
 const add=(p:WallPoint,q:WallPoint)=>{
  if(dist(p,q)<=margin)return;
  const key=p.x+","+p.y;let j=joints.get(key);
  if(!j){j={p,angles:[]};joints.set(key,j);}
  j.angles.push((Math.atan2(q.y-p.y,q.x-p.x)+tau)%tau);
 };
 for(const w of g.walls){add(w.a,w.b);add(w.b,w.a);}
 const out:WallPoint[]=[];
 for(const {p,angles} of joints.values()){
  const ordered=[...new Set(angles)].sort((a,b)=>a-b);
  for(let i=0;i<ordered.length;i++){
   const from=ordered[i],to=i+1<ordered.length?ordered[i+1]:ordered[0]+tau,span=to-from;
   if(span<=.00001)continue;
   // Reflex sectors need additional approaches near both sides of the
   // endpoint; ordinary corners normally need only the sector bisector.
   for(const t of span>Math.PI?[.25,.5,.75]:[.5]){
    const angle=from+span*t;
    for(const r of [2,.5,8]){
     const q={x:p.x+Math.cos(angle)*r,y:p.y+Math.sin(angle)*r};
     if(clear(q,q,g.tree)){out.push(q);break;}
    }
   }
  }
 }
 return g.corners=out;
}
export const MAX_ROOM_PORTAL_CHECKS=8192;
const MAX_ROUTE_NODES=320;
// First try the direct ray, then a bounded visibility graph through open
// portals AND free wall corners. Budgets are per route, not consumed by an
// earlier isolated lamp. This remains conservative when a complex route
// exceeds its budget; no unverified connection is ever accepted.
export function createLightRoomGate(state:ArchitectureScene,observers:readonly Pick<NativePlayerPlan,"position"|"zIndex">[]){
 const floors=new Map<number,RoomGeometry>();
 const routes=new Map<string,boolean>();
 const floor=(z:number)=>{let g=floors.get(z);if(!g){g=geometry(state,z);floors.set(z,g);}return g;};
 const connection=(origin:WallPoint,target:WallPoint,z:number)=>{
  const g=floor(z);
  if(clear(origin,target,g.tree))return true;
  if(!finite(origin)||!finite(target)||!clear(origin,origin,g.tree)||!clear(target,target,g.tree))return false;
  const key=JSON.stringify([z,origin.x,origin.y,target.x,target.y]);
  const cached=routes.get(key);if(cached!==undefined)return cached;
  const nodes=[...g.portals,...cornerPoints(g)]
   .sort((a,b)=>dist(origin,a)+dist(a,target)-dist(origin,b)-dist(b,target))
   .slice(0,MAX_ROUTE_NODES);
  const points=[origin,...nodes],cost=points.map(()=>Infinity),visited=new Set<number>();
  cost[0]=0;
  let remaining=MAX_ROOM_PORTAL_CHECKS;
  while(remaining>0){
   let best=-1,score=Infinity;
   for(let i=0;i<points.length;i++){
    if(visited.has(i))continue;
    const value=cost[i]+dist(points[i],target);
    if(value<score){best=i;score=value;}
   }
   if(best<0)break;
   visited.add(best);
   const from=points[best];
   remaining--;
   if(clear(from,target,g.tree)){routes.set(key,true);return true;}
   for(let j=1;j<points.length&&remaining>0;j++){
    if(visited.has(j))continue;
    const next=cost[best]+dist(from,points[j]);
    if(next>=cost[j])continue;
    remaining--;
    if(clear(from,points[j],g.tree))cost[j]=next;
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
