import {parseArchitecture,parseWallPath,architectureCapacity,MAX_WALL_POINTS,type ArchitectureScene,type WallPath,type WallPoint} from "./architectureModel.ts";
import {SMOKE_PREFIX,type ProviderItem} from "./visionProviderModel.ts";
export type SmokeObstacle=ProviderItem&{name?:string;visible?:boolean;position?:WallPoint;scale?:WallPoint;rotation?:number;points?:WallPoint[];style?:{closed?:boolean;tension?:number};attachedTo?:string};
export const isSmokeObstacle=(i:ProviderItem)=>i.metadata[SMOKE_PREFIX+"isVisionLine"]===true;
const key=(k:string)=>SMOKE_PREFIX+k;
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export function smokeObstaclePaths(item:SmokeObstacle,meta:Record<string,unknown>):WallPath[]|null{
 if(!isSmokeObstacle(item)||item.type!=="CURVE"||item.layer!=="POINTER"||item.visible!==false||item.attachedTo||!item.position||!item.scale||!Array.isArray(item.points)||item.points.length<2)return null;
 const m=item.metadata;
 // Smoke's mapped elevations and per-viewer walls do not have equivalent
 // semantics in TGM. Do not silently flatten them or broaden permissions.
 if(m[key("wallViewers")]!==undefined||m[key("wallDepth")]!==undefined||Array.isArray(meta[key("elevationMapping")])&&(meta[key("elevationMapping")] as unknown[]).length||meta[key("defaultElevation")]!==undefined&&String(meta[key("defaultElevation")])!=="-10")return null;
 if(item.style?.tension&&item.style.tension!==0)return null;
 if(![item.position.x,item.position.y,item.scale.x,item.scale.y,item.rotation??0].every(Number.isFinite)||!item.scale.x||!item.scale.y)return null;
 const door=m[key("isDoor")]===true,window=m[key("isWindow")]===true;
 const kind=door?"door":window?"window":"wall",open=door&&m[key("doorOpen")]===true,locked=door&&m[key("isDoorLocked")]===true,disabled=m[key("disabled")]===true;
 if(open&&locked)return null;
 const closed=item.style?.closed===true;
 if(door&&(item.points.length!==2||closed))return null;
 const a=(item.rotation??0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 const pts=item.points.map(p=>({x:item.position!.x+c*p.x*item.scale!.x-s*p.y*item.scale!.y,y:item.position!.y+s*p.x*item.scale!.x+c*p.y*item.scale!.y}));
 const groups:WallPoint[][]=[];
 if(window&&!door){const line=closed?[...pts,pts[0]]:pts;for(let i=0;i<line.length-1;i++)groups.push(line.slice(i,i+2));}
 else if(pts.length<=MAX_WALL_POINTS)groups.push(pts);
 else{
  const path=closed?[...pts,pts[0]]:pts;
  for(let i=0;i<path.length-1;i+=MAX_WALL_POINTS-1)groups.push(path.slice(i,i+MAX_WALL_POINTS));
 }
 const result:WallPath[]=[];
 for(let i=0;i<groups.length;i++){
  const p=parseWallPath({id:"smoke-"+item.id+(i?"-"+i:""),name:(item.name?.trim()||"Smoke").slice(0,72)+(groups.length>1?" "+(i+1):""),kind,points:groups[i],closed:kind==="wall"&&closed&&groups.length===1,enabled:!disabled||open,oneSided:m[key("doubleSided")]!==true,sight:window?"none":m[key("doubleSided")]===true?"both":"forward",collision:m[key("blocking")]===true,open,locked});
  if(!p)return null;result.push(p);
 }
 return result;
}
export function planSmokeMigration(scene:ArchitectureScene,items:readonly SmokeObstacle[],meta:Record<string,unknown>){
 const ready:{item:SmokeObstacle;paths:WallPath[]}[]=[],skipped:SmokeObstacle[]=[];
 const paths=[...scene.paths];
 for(const item of items.filter(isSmokeObstacle)){
  const converted=smokeObstaclePaths(item,meta);
  if(!converted||converted.some(p=>paths.some(x=>x.id===p.id&&!same(x,p)))){skipped.push(item);continue;}
  ready.push({item,paths:converted});
  for(const p of converted)if(!paths.some(x=>x.id===p.id))paths.push(p);
 }
 const next=parseArchitecture({...scene,paths});
 return {ready,skipped,next,added:paths.length-scene.paths.length,capacity:architectureCapacity({...scene,paths})};
}
export function verifiedSmokeSources(plan:ReturnType<typeof planSmokeMigration>,scene:ArchitectureScene,items:readonly SmokeObstacle[],meta:Record<string,unknown>){
 return plan.ready.filter(entry=>{
  const item=items.find(i=>i.id===entry.item.id);
  return !!item&&same(item,entry.item)&&same(smokeObstaclePaths(item,meta),entry.paths)&&entry.paths.every(p=>scene.paths.some(x=>same(x,p)));
 }).map(entry=>entry.item.id);
}
