import {parseArchitecture,parseWallPath,appendWallPoint,newWallPath,obstacleSight,SIGHT_DIRECTIONS,type ArchitectureScene,type WallPath,type WallPoint} from "./architectureModel.ts";
const distance=(a:WallPoint,b:WallPoint)=>Math.hypot(a.x-b.x,a.y-b.y);
const rounded=(p:WallPoint)=>({x:Math.round(p.x*10)/10,y:Math.round(p.y*10)/10});
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export function replaceObstacle(scene:ArchitectureScene,expected:WallPath,next:WallPath[]){
 const i=scene.paths.findIndex(p=>p.id===expected.id);if(i<0||!equal(scene.paths[i],expected))return null;
 return parseArchitecture({...scene,paths:[...scene.paths.slice(0,i),...next,...scene.paths.slice(i+1)]});
}
export function closestVertex(scene:ArchitectureScene,p:WallPoint,tolerance:number){
 if(!Number.isFinite(tolerance)||tolerance<=0)return null;
 let best:{path:WallPath;index:number;distance:number}|null=null;
 for(const path of scene.paths)for(let index=0;index<path.points.length;index++){
  const d=distance(path.points[index],p);if(d<=tolerance&&(!best||d<best.distance))best={path,index,distance:d};
 }
 return best;
}
export function closestSegment(scene:ArchitectureScene,p:WallPoint,tolerance:number,kind?:WallPath["kind"]){
 if(!Number.isFinite(tolerance)||tolerance<=0)return null;
 let best:{path:WallPath;index:number;t:number;point:WallPoint;distance:number}|null=null;
 for(const path of scene.paths){
  if(kind&&path.kind!==kind)continue;
  const n=path.closed?path.points.length:path.points.length-1;
  for(let index=0;index<n;index++){
   const a=path.points[index],b=path.points[(index+1)%path.points.length],dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
   if(len<1)continue;const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/len));
   const point={x:a.x+t*dx,y:a.y+t*dy},d=distance(p,point);
   if(d<=tolerance&&(!best||d<best.distance))best={path,index,t,point,distance:d};
  }
 }
 return best;
}
export function moveObstacleVertex(path:WallPath,index:number,p:WallPoint){
 if(!Number.isInteger(index)||index<0||index>=path.points.length)return null;
 const next=appendWallPoint([],p);if(!next)return null;
 return parseWallPath({...path,points:path.points.map((v,i)=>i===index?next[0]:v)});
}
export function reverseObstacle(path:WallPath){return parseWallPath({...path,points:[...path.points].reverse()});}
export function toggleObstacleDoor(scene:ArchitectureScene,expected:WallPath){
 return expected.kind!=="wall"&&expected.enabled&&!expected.locked?replaceObstacle(scene,expected,[{...expected,open:!expected.open}]):null;
}
// Two interior cut points on ONE segment. Keep the remaining geometry and
// orientation, including the wraparound segment of a closed enclosure.
export function cutObstacleDoor(scene:ArchitectureScene,expected:WallPath,index:number,t1:number,t2:number,doorId:string,tailId:string,doorName:string,kind:"door"|"window"="door"){
 const n=expected.points.length;
 if(expected.kind!=="wall"||!expected.enabled||!Number.isInteger(index)||index<0||index>=(expected.closed?n:n-1)||![t1,t2].every(t=>Number.isFinite(t)&&t>0&&t<1))return null;
 const a=expected.points[index],b=expected.points[(index+1)%n],at=(t:number)=>rounded({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
 const lo=at(Math.min(t1,t2)),hi=at(Math.max(t1,t2));if(distance(a,lo)<1||distance(lo,hi)<1||distance(hi,b)<1)return null;
 const door=newWallPath(doorId,doorName,kind,[lo,hi]);if(!door)return null;
 const inherited={...door,oneSided:expected.oneSided,collision:expected.collision,...(kind==="door"&&expected.sight?{sight:expected.sight}:{}),...(expected.elevation?{elevation:expected.elevation}:{})};
 if(expected.closed){
  const remainder=[hi,...Array.from({length:n},(_,i)=>expected.points[(index+1+i)%n]),lo];
  return replaceObstacle(scene,expected,[{...expected,closed:false,points:remainder},inherited]);
 }
 return replaceObstacle(scene,expected,[{...expected,points:[...expected.points.slice(0,index+1),lo]},inherited,{...expected,id:tailId,points:[hi,...expected.points.slice(index+1)]}]);
}
// Quadratic Bezier, sampled to a bounded polyline (native walls are linear).
// The middle click is a control point, not necessarily on the curve.
export function curvedWallPoints(points:readonly WallPoint[]):WallPoint[]|null{
 if(points.length!==3)return null;
 const [a,c,b]=points;if(distance(a,b)<1)return null;
 const length=distance(a,c)+distance(c,b);
 const steps=Math.max(4,Math.min(32,Math.ceil(length/20)));
 let out:WallPoint[]=[];
 for(let i=0;i<=steps;i++){
  const t=i/steps,u=1-t,p=rounded({x:u*u*a.x+2*u*t*c.x+t*t*b.x,y:u*u*a.y+2*u*t*c.y+t*t*b.y});
  const next=appendWallPoint(out,p);if(next)out=next;
 }
 if(out.length<2||distance(out[out.length-1],b)>.15)return null;
 return out;
}

export function toggleObstacleLock(scene:ArchitectureScene,expected:WallPath){
 return expected.kind!=="wall"&&expected.enabled&&!expected.open?replaceObstacle(scene,expected,[{...expected,locked:!expected.locked}]):null;
}
export function cycleObstacleSight(scene:ArchitectureScene,expected:WallPath){
 const sight=SIGHT_DIRECTIONS[(SIGHT_DIRECTIONS.indexOf(obstacleSight(expected))+1)%SIGHT_DIRECTIONS.length];
 return replaceObstacle(scene,expected,[{...expected,sight,oneSided:sight==="forward"||sight==="reverse"}]);
}
// Two independent click targets on opposite sides of the actual opening.
export function openingControls(path:WallPath,radius:number){
 if(path.kind==="wall"||!path.enabled||!Number.isFinite(radius)||radius<=0)return [];
 const [a,b]=path.points,dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
 if(len<1)return [];
 const center={x:(a.x+b.x)/2,y:(a.y+b.y)/2},offset=radius*1.35;
 const at=(s:number)=>({x:center.x+dy/len*offset*s,y:center.y-dx/len*offset*s});
 return [{kind:"open" as const,position:at(1),radius},{kind:"lock" as const,position:at(-1),radius}];
}
export function hitOpeningControl(scene:ArchitectureScene,point:WallPoint,radius:number){
 let best:{path:WallPath;kind:"open"|"lock";distance:number}|null=null;
 for(const path of scene.paths)for(const c of openingControls(path,radius)){
  const d=distance(c.position,point);
  if(d<=radius&&(!best||d<best.distance))best={path,kind:c.kind,distance:d};
 }
 return best;
}
