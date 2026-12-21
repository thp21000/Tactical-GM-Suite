import type {ArchitectureScene,WallPoint} from "./architectureModel.ts";
import {elevationOf} from "./architectureElevationModel.ts";
export type CollisionSegment={a:WallPoint;b:WallPoint;elevation:number};
export function collisionSegments(scene:ArchitectureScene):CollisionSegment[]{
 return scene.paths.flatMap(p=>!p.enabled||!p.collision||p.open?[]:p.points.slice(1).map((b,i)=>({a:p.points[i],b,elevation:elevationOf(p)})).concat(p.closed?[{a:p.points[p.points.length-1],b:p.points[0],elevation:elevationOf(p)}]:[]));
}
const cross=(a:WallPoint,b:WallPoint)=>a.x*b.y-a.y*b.x;
const diff=(a:WallPoint,b:WallPoint)=>({x:a.x-b.x,y:a.y-b.y});
export const sameCollisionPoint=(a:WallPoint,b:WallPoint)=>a.x===b.x&&a.y===b.y;
// Sweep the token centre, not just its destination. Both sides block movement;
// oneSided is a visibility setting. Allow exiting a point exactly on a wall.
export function crossesCollisionWall(from:WallPoint,to:WallPoint,walls:readonly CollisionSegment[],elevation=0){
 if(![from.x,from.y,to.x,to.y].every(Number.isFinite)||sameCollisionPoint(from,to))return false;
 const d=diff(to,from);
 return walls.some(w=>{
  if(w.elevation<elevation)return false;
  const s=diff(w.b,w.a),q=diff(w.a,from),denom=cross(d,s);
  if(Math.abs(denom)<=1e-9)return false;
  const t=cross(q,s)/denom,u=cross(q,d)/denom;
  return t>1e-8&&t<=1+1e-8&&u>=-1e-8&&u<=1+1e-8;
 });
}
export type CollisionToken={id:string;position:WallPoint;elevation:number};
export type CollisionCorrection={id:string;attempted:WallPoint;safe:WallPoint};
export function reconcileCollisionMoves(previous:ReadonlyMap<string,WallPoint>,tokens:readonly CollisionToken[],walls:readonly CollisionSegment[]){
 const positions=new Map<string,WallPoint>(),corrections:CollisionCorrection[]=[];
 for(const token of tokens){
  const to=token.position;if(![to.x,to.y].every(Number.isFinite))continue;
  const from=previous.get(token.id);
  if(from&&crossesCollisionWall(from,to,walls,token.elevation)){positions.set(token.id,{...from});corrections.push({id:token.id,attempted:{...to},safe:{...from}});}
  else positions.set(token.id,{...to});
 }
 return {positions,corrections};
}
