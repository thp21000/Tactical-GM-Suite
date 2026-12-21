import {elevationOf,wallsAtElevation} from "./architectureElevationModel.ts";
import {unitToPixels,validDpi} from "../range/services/rangeUnits.ts";
import type {RangeGridInfo} from "../range/rangeTypes";
import {diagnoseVision,diagnoseVisionOverview,visionFieldAt,type VisionProfile,type VisionOverviewTarget} from "./visionProfileModel.ts";
import {effectiveVisionProfile} from "./visionConditionModel.ts";
import {rayWallFraction,type LightWall,type LightPoint} from "./lightModel.ts";
import {firstMagicalDarknessDistance} from "./zoneModel.ts";

export const VISION_PREVIEW_KEY="fr.quentin.tactical-gm-suite/environment/visionPreview";
export const VISION_PREVIEW_STATUS="fr.quentin.tactical-gm-suite/environment/visionPreviewStatus";
export const VISION_PREVIEW_OWNER="fr.quentin.tactical-gm-suite/environment/localVisionPreview";
export type VisionPreviewRequest={room:string;token:string;surface?:true;cells?:number;nonce?:string};
export function parseVisionPreview(raw:string|null):VisionPreviewRequest|null{
 try{const x=JSON.parse(raw??"null");return x&&typeof x.room==="string"&&x.room.length>0&&x.room.length<=128&&typeof x.token==="string"&&x.token.length>0&&x.token.length<=128&&(x.surface===undefined||x.surface===true)&&(x.cells===undefined||validPreviewCells(x.cells))&&(x.nonce===undefined||typeof x.nonce==="string"&&x.nonce.length>0&&x.nonce.length<=128)?{room:x.room,token:x.token,...(x.surface===true?{surface:true as const}:{}),...(x.cells===undefined?{}:{cells:x.cells}),...(x.nonce===undefined?{}:{nonce:x.nonce})}:null;}catch{return null;}
}
export type PreviewColor="occlusion"|"field"|"clear"|"impaired"|"blocked"|"unknown";
export type PreviewLine={color:PreviewColor;points:LightPoint[]};
export const PREVIEW_MAX_CELLS=30,PREVIEW_DEFAULT_CELLS=12;
export function validPreviewCells(cells:unknown):cells is number{return typeof cells==="number"&&Number.isInteger(cells)&&cells>=1&&cells<=PREVIEW_MAX_CELLS;}
export function previewRadius(profile:VisionProfile,grid:RangeGridInfo,cells?:number):number|null{
 if(!validDpi(grid.dpi))return null;
 if(cells!==undefined&&!validPreviewCells(cells))return null;
 const radius=profile.field?.limit?unitToPixels(profile.field.limit.value,profile.field.limit.unit,grid):grid.dpi*(cells??PREVIEW_DEFAULT_CELLS);
 return radius===undefined||!Number.isFinite(radius)||radius<=0?null:Math.min(radius,grid.dpi*(cells??PREVIEW_MAX_CELLS),100000);
}
export function fieldOutline(profile:VisionProfile,origin:LightPoint,rotation:number,grid:RangeGridInfo,cells?:number):PreviewLine|null{
 if(profile.enabled===false||profile.blinded||!validDpi(grid.dpi)||![origin.x,origin.y].every(Number.isFinite))return null;
 const field=profile.field,angle=field?.angle??360;
 if(angle<360&&!Number.isFinite(rotation))return null;
 const r=previewRadius(profile,grid,cells);if(r===null)return null;
 const direction=angle===360?0:rotation+(field?.offset??0);
 const count=Math.max(2,Math.ceil(angle/6));
 const arc=Array.from({length:count+1},(_,i)=>{
  const theta=(direction-angle/2+angle*i/count)*Math.PI/180;
  return {x:origin.x+Math.sin(theta)*r,y:origin.y-Math.cos(theta)*r};
 });
 return {color:"field",points:angle===360?arc:[origin,...arc,origin]};
}
type Input=Parameters<typeof diagnoseVisionOverview>[0];
// Bounding-box rejection only: keep every segment that could intersect a ray.
// Do not filter the light-source wall lists, which have different origins.
export function nearbyVisionWalls(walls:LightWall[]|null,origin:LightPoint,radius:number):LightWall[]|null{
 if(walls===null||!Number.isFinite(radius)||radius<0||![origin.x,origin.y].every(Number.isFinite))return walls;
 return walls.filter(w=>Math.max(w.a.x,w.b.x)>=origin.x-radius&&Math.min(w.a.x,w.b.x)<=origin.x+radius&&Math.max(w.a.y,w.b.y)>=origin.y-radius&&Math.min(w.a.y,w.b.y)<=origin.y+radius);
}
export function localVisionInput(input:Input,radius:number):Input{
 return {...input,walls:nearbyVisionWalls(input.walls,input.observer,radius)};
}

export function buildVisionPreview(input:Input,observerId:string,targets:readonly VisionOverviewTarget[],cells?:number):PreviewLine[]{
 if(!validDpi(input.grid.dpi)||![input.observer.x,input.observer.y].every(Number.isFinite))return [];
 const source=effectiveVisionProfile(input.profile,input.observerConditions??[],input.system).effective;
 if(source.enabled===false)return [];
 const outline=fieldOutline(source,input.observer,input.observerRotation??NaN,input.grid,cells);
 if(cells!==undefined&&!validPreviewCells(cells))return [];
 const max=Math.min(input.grid.dpi*(cells??PREVIEW_MAX_CELLS),100000);
 const near=targets.filter(t=>t.visible&&Math.hypot(t.position.x-input.observer.x,t.position.y-input.observer.y)<=max);
 const byId=new Map(near.map(t=>[t.id,t]));
 const overview=diagnoseVisionOverview(localVisionInput(input,max),observerId,near);
 const rays:PreviewLine[]=overview.rows.flatMap(row=>{
  const target=byId.get(row.id);if(!target||row.diagnosis.distance===0)return [];
  const result=row.diagnosis.result?.visibility;
  const color:PreviewColor=result==="clear"?"clear":result==="blocked"?"blocked":result?"impaired":"unknown";
  return [{color,points:[input.observer,target.position]}];
 });
 return [...(outline?[outline]:[]),...rays];
}

export type SurfaceColor="bright"|"dim"|"dark"|"grey"|"impaired"|"unknown";
export type SurfaceSample={point:LightPoint;color:SurfaceColor;size?:number};
export type VisionSurface={size:number;samples:SurfaceSample[]};
export const SURFACE_SIDE=16,SURFACE_REFINEMENT_LIMIT=48,SURFACE_MAX_PROBES=SURFACE_SIDE**2+4*SURFACE_REFINEMENT_LIMIT;
// Sample only; never a fog polygon. Each inset square represents its center,
// not the whole cell. Blocked locations have no mark. No target conditions.
export function buildVisionSurface(input:Input,cells?:number):VisionSurface{
 const empty={size:0,samples:[]};
 const source=effectiveVisionProfile(input.profile,input.observerConditions??[],input.system).effective;
 const radius=previewRadius(source,input.grid,cells);
 if(source.enabled===false||source.blinded||radius===null||![input.observer.x,input.observer.y].every(Number.isFinite))return empty;
 if((source.field?.angle??360)<360&&!Number.isFinite(input.observerRotation))return empty;
 const local=localVisionInput(input,radius);
 const step=2*radius/SURFACE_SIDE,samples:SurfaceSample[]=[];
 type Probe={point:LightPoint;color:SurfaceColor|"blocked"|"outside"};
 const probe=(dx:number,dy:number):Probe=>{
  const point={x:input.observer.x+dx,y:input.observer.y+dy};
  if(Math.hypot(dx,dy)>radius)return {point,color:"outside"};
  const field=visionFieldAt(source.field,input.observer,point,input.observerRotation,input.grid);
  if(field==="outsideRange"||field==="outsideAngle")return {point,color:"outside"};
  const d=diagnoseVision({...local,target:point});
  if(d.result?.visibility==="blocked")return {point,color:"blocked"};
  const color:SurfaceColor=!d.result?"unknown":d.result.visibility!=="clear"?"impaired":d.result.render==="grey"?"grey":d.effective==="bright"?"bright":d.effective==="dim"?"dim":d.effective==="dark"?"dark":"unknown";
  return {point,color};
 };
 const grid=Array.from({length:SURFACE_SIDE**2},(_,i)=>probe((i%SURFACE_SIDE+.5-SURFACE_SIDE/2)*step,(Math.floor(i/SURFACE_SIDE)+.5-SURFACE_SIDE/2)*step));
 const candidates=grid.map((p,i)=>{
  const x=i%SURFACE_SIDE,y=Math.floor(i/SURFACE_SIDE);
  const neighbors=[...(x>0?[i-1]:[]),...(x<SURFACE_SIDE-1?[i+1]:[]),...(y>0?[i-SURFACE_SIDE]:[]),...(y<SURFACE_SIDE-1?[i+SURFACE_SIDE]:[])];
  // Prefer occlusion and light transitions over the outer radius boundary.
  const score=neighbors.reduce((n,j)=>n+(grid[j].color===p.color?0:grid[j].color==="outside"||p.color==="outside"?1:4),0);
  return {i,score};
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.i-b.i).slice(0,SURFACE_REFINEMENT_LIMIT);
 const refine=new Set(candidates.map(x=>x.i));
 const add=(p:Probe,size?:number)=>{if(p.color!=="blocked"&&p.color!=="outside")samples.push({point:p.point,color:p.color,...(size===undefined?{}:{size})});};
 grid.forEach((p,i)=>{
  if(!refine.has(i)){add(p);return;}
  const dx=p.point.x-input.observer.x,dy=p.point.y-input.observer.y;
  for(const x of [-.25,.25])for(const y of [-.25,.25])add(probe(dx+x*step,dy+y*step),step*.36);
 });
 return {size:step*.72,samples};
}

export const OCCLUSION_BASE_RAYS=72,OCCLUSION_ENDPOINTS=24,OCCLUSION_MAX_RAYS=OCCLUSION_BASE_RAYS+1+OCCLUSION_ENDPOINTS*3;
/** Obstacle-only contour. Exact intersection distance on each sampled ray;
 * interpolation between rays remains approximate and lighting is shown separately. */
export function buildOcclusionOutline(input:Input,cells?:number):PreviewLine|null{
 const source=effectiveVisionProfile(input.profile,input.observerConditions??[],input.system).effective;
 const radius=previewRadius(source,input.grid,cells),origin=input.observer;
 const angle=source.field?.angle??360;
 if(source.enabled===false||source.blinded||radius===null||input.walls===null||![origin.x,origin.y].every(Number.isFinite)||angle<360&&!Number.isFinite(input.observerRotation))return null;
 const direction=angle===360?0:(input.observerRotation??0)+(source.field?.offset??0);
 const start=(direction-angle/2)*Math.PI/180,span=angle*Math.PI/180;
 const n=Math.max(2,Math.ceil(OCCLUSION_BASE_RAYS*angle/360));
 const offsets=Array.from({length:n+1},(_,i)=>span*i/n);
 const walls=nearbyVisionWalls(wallsAtElevation(input.walls,elevationOf(source)),origin,radius)??[];
 const endpoints=walls.flatMap(w=>[w.a,w.b]).map(p=>({p,d:Math.hypot(p.x-origin.x,p.y-origin.y)})).filter(e=>e.d>0&&e.d<=radius).sort((a,b)=>a.d-b.d).slice(0,OCCLUSION_ENDPOINTS);
 for(const {p} of endpoints){
  const bearing=Math.atan2(p.x-origin.x,-(p.y-origin.y));
  const relative=((bearing-start)%(2*Math.PI)+2*Math.PI)%(2*Math.PI);
  for(const delta of [-.0001,0,.0001]){let t=relative+delta;if(angle===360)t=(t+span)%span;if(t>=0&&t<=span)offsets.push(t);}
 }
 const points=[...new Set(offsets)].sort((a,b)=>a-b).map(t=>{
  const theta=start+t,dx=Math.sin(theta),dy=-Math.cos(theta);
  const target={x:origin.x+dx*radius,y:origin.y+dy*radius};
  let distance=radius;
  for(const wall of walls){const fraction=rayWallFraction(origin,target,wall);if(fraction!==null)distance=Math.min(distance,fraction*radius);}
  if(!(input.system==="PF2E"&&source.sense==="greaterDarkvision")){
   const dark=firstMagicalDarknessDistance(input.zones,origin,{x:origin.x+dx*distance,y:origin.y+dy*distance});
   if(dark!==null)distance=Math.min(distance,dark);
  }
  return {x:origin.x+dx*distance,y:origin.y+dy*distance};
 });
 return {color:"occlusion",points:angle===360?points:[origin,...points,origin]};
}

export type PreviewPlanEntry={key:string;signature:string};
export type ExistingPreviewEntry={id:string;key:string;signature:string};
// Pure reconciliation. Duplicate and legacy items are removed, unchanged
// items are preserved. A failed operation can be retried from actual items.
export function reconcileVisionPreview(existing:readonly ExistingPreviewEntry[],desired:readonly PreviewPlanEntry[]){
 const want=new Map(desired.map(d=>[d.key,d.signature])),keep=new Set<string>(),remove:string[]=[];
 for(const item of existing){
  if(want.get(item.key)===item.signature&&want.has(item.key)&&!keep.has(item.key))keep.add(item.key);
  else remove.push(item.id);
 }
 return {remove,add:desired.filter(d=>!keep.has(d.key)).map(d=>d.key)};
}

export type GmPreviewCandidate={id:string;configured:boolean;profile:VisionProfile;visible?:boolean;hidden?:boolean;assignment?:{playerId?:string}};
/** GM diagnostic overlays can originate from masked/unassigned tokens.
 * Never use this predicate to grant player fog or private transport access. */
export function gmPreviewEligible(token:GmPreviewCandidate){return token.configured&&token.profile.enabled!==false;}
export function singleGmPreviewToken(tokens:readonly GmPreviewCandidate[]){
 const active=tokens.filter(gmPreviewEligible);return active.length===1?active[0].id:"";
}
export type GmPreviewStatus="requested"|"rendered"|"empty"|"inactive"|"error";
export function matchingGmPreviewStatus(raw:string|null,request:VisionPreviewRequest|null):{state:GmPreviewStatus;count:number}|null{
 if(!request)return null;
 try{const x=JSON.parse(raw??"null");if(!x||x.room!==request.room||x.token!==request.token||x.nonce!==request.nonce||!["requested","rendered","empty","inactive","error"].includes(x.state)||!Number.isInteger(x.count)||x.count<0||x.count>1000)return null;return {state:x.state,count:x.count};}catch{return null;}
}
