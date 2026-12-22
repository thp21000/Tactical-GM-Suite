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
export function reconcileCollisionMoves(previous:ReadonlyMap<string,WallPoint>,tokens:readonly CollisionToken[],walls:readonly CollisionSegment[],allowed:ReadonlySet<string>=new Set()){
 const positions=new Map<string,WallPoint>(),corrections:CollisionCorrection[]=[];
 for(const token of tokens){
  const to=token.position;if(![to.x,to.y].every(Number.isFinite))continue;
  const from=previous.get(token.id);
  if(from&&!allowed.has(token.id)&&crossesCollisionWall(from,to,walls,token.elevation)){positions.set(token.id,{...from});corrections.push({id:token.id,attempted:{...to},safe:{...from}});}
  else positions.set(token.id,{...to});
 }
 return {positions,corrections};
}

// Local GM grants, never stored in token or scene metadata. A grant is bound
// to the last observed position and consumed by the first distinct move.
export const SPECIAL_MOVE_TTL_MS=15000;
export const MAX_SPECIAL_MOVES=16;
export type SpecialMoveGrant={origin:WallPoint;expires:number;destination?:WallPoint};
export function grantSpecialMoves(existing:ReadonlyMap<string,SpecialMoveGrant>,tokens:readonly CollisionToken[],now=Date.now()){
 const grants=new Map([...existing].filter(([,g])=>g.expires>now));
 let count=0;
 for(const t of tokens){
  if(![t.position.x,t.position.y].every(Number.isFinite)||(!grants.has(t.id)&&grants.size>=MAX_SPECIAL_MOVES))continue;
  grants.set(t.id,{origin:{...t.position},expires:now+SPECIAL_MOVE_TTL_MS});count++;
 }
 return {grants,count};
}
export function consumeSpecialMoves(existing:ReadonlyMap<string,SpecialMoveGrant>,previous:ReadonlyMap<string,WallPoint>,tokens:readonly CollisionToken[],now=Date.now()){
 const grants=new Map<string,SpecialMoveGrant>(),allowed=new Set<string>();
 for(const t of tokens){
  const g=existing.get(t.id),from=previous.get(t.id);
  if(!g||g.expires<=now||!from||!sameCollisionPoint(g.origin,from)||![t.position.x,t.position.y].every(Number.isFinite))continue;
  if(sameCollisionPoint(from,t.position))grants.set(t.id,g);
  else if(!g.destination||sameCollisionPoint(g.destination,t.position))allowed.add(t.id);
 }
 return {grants,allowed};
}

// Explicit GM relocation: preserve the relative arrangement of the selection.
// No inference from distance, portal names or unverified third-party metadata.
export type TargetedMove={id:string;origin:WallPoint;destination:WallPoint};
export function planTargetedMoves(tokens:readonly CollisionToken[],destination:WallPoint):TargetedMove[]{
 if(!tokens.length||tokens.length>MAX_SPECIAL_MOVES||new Set(tokens.map(t=>t.id)).size!==tokens.length||![destination.x,destination.y].every(Number.isFinite))return [];
 const anchor=tokens[0].position;
 const moves=tokens.map(t=>({id:t.id,origin:{...t.position},destination:{x:destination.x+(t.position.x-anchor.x),y:destination.y+(t.position.y-anchor.y)}}));
 return moves.every(m=>[m.origin.x,m.origin.y,m.destination.x,m.destination.y].every(Number.isFinite))?moves:[];
}
export function grantTargetedMoves(existing:ReadonlyMap<string,SpecialMoveGrant>,moves:readonly TargetedMove[],now=Date.now()){
 const grants=new Map([...existing].filter(([,g])=>g.expires>now));
 if(!moves.length||moves.length>MAX_SPECIAL_MOVES||new Set(moves.map(m=>m.id)).size!==moves.length||moves.some(m=>![m.origin.x,m.origin.y,m.destination.x,m.destination.y].every(Number.isFinite)))return null;
 if(new Set([...grants.keys(),...moves.map(m=>m.id)]).size>MAX_SPECIAL_MOVES)return null;
 for(const m of moves)grants.set(m.id,{origin:{...m.origin},destination:{...m.destination},expires:now+SPECIAL_MOVE_TTL_MS});
 return grants;
}
