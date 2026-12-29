import {validSightLimit,type SightLimit} from "./perceptionWeatherModel.ts";
import {validVisionElevation} from "./architectureElevationModel.ts";
// Portable scene geometry; authoring never creates a native fog object.
export const ARCHITECTURE_KEY="fr.quentin.tactical-gm-suite/environment/architecture";
export const ARCHITECTURE_TOOL="fr.quentin.tactical-gm-suite/environment/architectureTool";
export const ARCHITECTURE_GUIDE=ARCHITECTURE_TOOL+"/guide";
export const MAX_WALL_PATHS=100,MAX_WALL_POINTS=64,MAX_ARCHITECTURE_BYTES=12000;
export type WallPoint={x:number;y:number};
export type WallKind="wall"|"door"|"window";
export type SightDirection="both"|"forward"|"reverse"|"none";
export const SIGHT_DIRECTIONS=["both","forward","reverse","none"] as const;
export type WallPath={id:string;name:string;kind:WallKind;points:WallPoint[];closed:boolean;enabled:boolean;oneSided:boolean;sight?:SightDirection;collision:boolean;open:boolean;locked:boolean;elevation?:number;playerRequest?:true};
export type ArchitectureScene={v:1;paths:WallPath[];native?:true;playerVision?:true;autoVision?:false;collisions?:false;sharing?:"party"|"group";magicalDarkness?:true;nativeLighting?:true;sightLimit?:SightLimit;sceneConcealment?:true};
export const emptyArchitecture=():ArchitectureScene=>({v:1,paths:[]});
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const text=(x:unknown,max:number):x is string=>typeof x==="string"&&x.trim().length>0&&x.length<=max;
const number=(x:unknown):x is number=>typeof x==="number"&&Number.isFinite(x)&&Math.abs(x)<=1000000;
const point=(x:unknown):x is WallPoint=>record(x)&&number(x.x)&&number(x.y)&&Object.keys(x).every(k=>k==="x"||k==="y");
const distance=(a:WallPoint,b:WallPoint)=>Math.hypot(a.x-b.x,a.y-b.y);
export function appendWallPoint(points:readonly WallPoint[],p:WallPoint):WallPoint[]|null{
 if(!point(p)||points.length>=MAX_WALL_POINTS)return null;
 const next={x:Math.round(p.x*10)/10,y:Math.round(p.y*10)/10};
 if(points.length&&distance(points[points.length-1],next)<1)return null;
 return [...points,next];
}
export function parseWallPath(raw:unknown):WallPath|null{
 if(!record(raw)||!text(raw.id,128)||!text(raw.name,80)||!["wall","door","window"].includes(String(raw.kind))||!Array.isArray(raw.points)||raw.points.length<2||raw.points.length>MAX_WALL_POINTS||!raw.points.every(point))return null;
 if(!["closed","enabled","oneSided","collision","open","locked"].every(k=>typeof raw[k]==="boolean")||raw.sight!==undefined&&!SIGHT_DIRECTIONS.includes(raw.sight as SightDirection)||raw.elevation!==undefined&&!validVisionElevation(raw.elevation)||raw.playerRequest!==undefined&&(raw.playerRequest!==true||raw.kind!=="door"))return null;
 if(raw.closed&&(raw.points.length<3||raw.kind!=="wall")||raw.kind!=="wall"&&raw.points.length!==2||raw.kind==="wall"&&(raw.open||raw.locked)||raw.open&&raw.locked)return null;
 const points=raw.points as WallPoint[];
 if(points.some((p,i)=>i>0&&distance(points[i-1],p)<1)||raw.closed&&distance(points[0],points[points.length-1])<1)return null;
 return {id:raw.id,name:raw.name,kind:raw.kind as WallKind,points:points.map(p=>({x:p.x,y:p.y})),closed:raw.closed as boolean,enabled:raw.enabled as boolean,oneSided:raw.oneSided as boolean,...(raw.sight!==undefined?{sight:raw.sight as SightDirection}:{}),collision:raw.collision as boolean,open:raw.open as boolean,locked:raw.locked as boolean,...(validVisionElevation(raw.elevation)&&raw.elevation>0?{elevation:raw.elevation}:{}),...(raw.playerRequest===true?{playerRequest:true as const}:{})};
}
export function parseArchitecture(raw:unknown):ArchitectureScene|null{
 if(raw==null)return emptyArchitecture();
 if(!record(raw)||raw.v!==1||raw.native!==undefined&&raw.native!==true||raw.playerVision!==undefined&&(raw.playerVision!==true||raw.native!==true)||raw.autoVision!==undefined&&raw.autoVision!==false||raw.collisions!==undefined&&raw.collisions!==false||raw.sharing!==undefined&&raw.sharing!=="party"&&raw.sharing!=="group"||raw.magicalDarkness!==undefined&&raw.magicalDarkness!==true||raw.nativeLighting!==undefined&&raw.nativeLighting!==true||raw.sightLimit!==undefined&&!validSightLimit(raw.sightLimit)||raw.sceneConcealment!==undefined&&raw.sceneConcealment!==true||!Array.isArray(raw.paths)||raw.paths.length>MAX_WALL_PATHS)return null;
 const paths=raw.paths.map(parseWallPath);
 if(paths.some(p=>!p)||new Set(paths.map(p=>p?.id)).size!==paths.length)return null;
 const value:ArchitectureScene={v:1,paths:paths as WallPath[],...(raw.native===true?{native:true as const}:{}),...(raw.playerVision===true?{playerVision:true as const}:{}),...(raw.autoVision===false?{autoVision:false as const}:{}),...(raw.collisions===false?{collisions:false as const}:{}),...(raw.sharing==="party"||raw.sharing==="group"?{sharing:raw.sharing}:{}),...(raw.magicalDarkness===true?{magicalDarkness:true as const}:{}),...(raw.nativeLighting===true?{nativeLighting:true as const}:{}),...(validSightLimit(raw.sightLimit)?{sightLimit:raw.sightLimit}:{}),...(raw.sceneConcealment===true?{sceneConcealment:true as const}:{})};
 return new TextEncoder().encode(JSON.stringify(value)).length<=MAX_ARCHITECTURE_BYTES?value:null;
}
export function newWallPath(id:string,name:string,kind:WallKind,points:WallPoint[],closed=false,elevation=0){
 return parseWallPath({id,name,kind,points,closed,enabled:true,oneSided:false,collision:true,open:false,locked:false,elevation});
}
export function addWallPath(scene:ArchitectureScene,path:WallPath|null){return path?parseArchitecture({...scene,paths:[...scene.paths,path]}):null;}
export function patchWallPath(scene:ArchitectureScene,id:string,patch:Partial<Pick<WallPath,"name"|"enabled"|"oneSided"|"sight"|"collision"|"open"|"locked"|"elevation"|"playerRequest">>){
 if(!scene.paths.some(p=>p.id===id))return null;
 return parseArchitecture({...scene,paths:scene.paths.map(p=>p.id===id?{...p,...patch}:p)});
}
// Existing windows stay transparent unless explicitly changed. Existing
// one-sided paths keep their winding. "none" affects sight only.
export function obstacleSight(p:WallPath):SightDirection{return p.sight??(p.kind==="window"?"none":p.oneSided?"forward":"both");}
export function sightPoints(p:WallPath){return obstacleSight(p)==="reverse"?[...p.points].reverse():p.points;}
export function architectureSegments(scene:ArchitectureScene){
 return scene.paths.flatMap(p=>{
  if(!p.enabled||p.open)return [];
  const sight=obstacleSight(p),points=sightPoints(p),oneSided=sight==="forward"||sight==="reverse",blocksSight=sight!=="none";
  const segment=(a:WallPoint,b:WallPoint)=>({pathId:p.id,kind:p.kind,a,b,oneSided,collision:p.collision,blocksSight});
  return points.slice(1).map((b,i)=>segment(points[i],b)).concat(p.closed?[segment(points[points.length-1],points[0])]:[]);
 });
}
export function architectureGuideOwned(i:{type:string;metadata:Record<string,unknown>}){return (i.type==="CURVE"||i.type==="SHAPE")&&i.metadata[ARCHITECTURE_GUIDE]===true;}

// Default automatic mode. A deliberate scene stop is persistent.
export function shouldAutoActivateVision(state:ArchitectureScene|null,activeCount:number,filled:boolean|null,paused:boolean){
 return !!state&&state.autoVision!==false&&activeCount>0&&!paused&&(!state.native||!state.playerVision||filled!==true);
}
