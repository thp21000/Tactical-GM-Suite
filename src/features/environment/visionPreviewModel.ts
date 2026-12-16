import {unitToPixels,validDpi} from "../range/services/rangeUnits.ts";
import type {RangeGridInfo} from "../range/rangeTypes";
import {diagnoseVision,diagnoseVisionOverview,visionFieldAt,type VisionProfile,type VisionOverviewTarget} from "./visionProfileModel.ts";
import {effectiveVisionProfile} from "./visionConditionModel.ts";
import type {LightPoint} from "./lightModel.ts";

export const VISION_PREVIEW_KEY="fr.quentin.tactical-gm-suite/environment/visionPreview";
export const VISION_PREVIEW_OWNER="fr.quentin.tactical-gm-suite/environment/localVisionPreview";
export type VisionPreviewRequest={room:string;token:string;surface?:true};
export function parseVisionPreview(raw:string|null):VisionPreviewRequest|null{
 try{const x=JSON.parse(raw??"null");return x&&typeof x.room==="string"&&x.room.length>0&&x.room.length<=128&&typeof x.token==="string"&&x.token.length>0&&x.token.length<=128&&(x.surface===undefined||x.surface===true)?{room:x.room,token:x.token,...(x.surface===true?{surface:true as const}:{})}:null;}catch{return null;}
}
export type PreviewColor="field"|"clear"|"impaired"|"blocked"|"unknown";
export type PreviewLine={color:PreviewColor;points:LightPoint[]};
export const PREVIEW_MAX_CELLS=30,PREVIEW_DEFAULT_CELLS=12;
export function previewRadius(profile:VisionProfile,grid:RangeGridInfo):number|null{
 if(!validDpi(grid.dpi))return null;
 const radius=profile.field?.limit?unitToPixels(profile.field.limit.value,profile.field.limit.unit,grid):grid.dpi*PREVIEW_DEFAULT_CELLS;
 return radius===undefined||!Number.isFinite(radius)||radius<=0?null:Math.min(radius,grid.dpi*PREVIEW_MAX_CELLS,100000);
}
export function fieldOutline(profile:VisionProfile,origin:LightPoint,rotation:number,grid:RangeGridInfo):PreviewLine|null{
 if(profile.blinded||!validDpi(grid.dpi)||![origin.x,origin.y].every(Number.isFinite))return null;
 const field=profile.field,angle=field?.angle??360;
 if(angle<360&&!Number.isFinite(rotation))return null;
 const r=previewRadius(profile,grid);if(r===null)return null;
 const direction=angle===360?0:rotation+(field?.offset??0);
 const count=Math.max(2,Math.ceil(angle/6));
 const arc=Array.from({length:count+1},(_,i)=>{
  const theta=(direction-angle/2+angle*i/count)*Math.PI/180;
  return {x:origin.x+Math.sin(theta)*r,y:origin.y-Math.cos(theta)*r};
 });
 return {color:"field",points:angle===360?arc:[origin,...arc,origin]};
}
type Input=Parameters<typeof diagnoseVisionOverview>[0];
export function buildVisionPreview(input:Input,observerId:string,targets:readonly VisionOverviewTarget[]):PreviewLine[]{
 if(!validDpi(input.grid.dpi)||![input.observer.x,input.observer.y].every(Number.isFinite))return [];
 const source=effectiveVisionProfile(input.profile,input.observerConditions??[],input.system).effective;
 const outline=fieldOutline(source,input.observer,input.observerRotation??NaN,input.grid);
 const max=Math.min(input.grid.dpi*PREVIEW_MAX_CELLS,100000);
 const near=targets.filter(t=>t.visible&&Math.hypot(t.position.x-input.observer.x,t.position.y-input.observer.y)<=max);
 const byId=new Map(near.map(t=>[t.id,t]));
 const overview=diagnoseVisionOverview(input,observerId,near);
 const rays:PreviewLine[]=overview.rows.flatMap(row=>{
  const target=byId.get(row.id);if(!target||row.diagnosis.distance===0)return [];
  const result=row.diagnosis.result?.visibility;
  const color:PreviewColor=result==="clear"?"clear":result==="blocked"?"blocked":result?"impaired":"unknown";
  return [{color,points:[input.observer,target.position]}];
 });
 return [...(outline?[outline]:[]),...rays];
}

export type SurfaceColor="bright"|"dim"|"dark"|"grey"|"impaired"|"unknown";
export type SurfaceSample={point:LightPoint;color:SurfaceColor};
export type VisionSurface={size:number;samples:SurfaceSample[]};
export const SURFACE_SIDE=16;
// Sample only; never a fog polygon. Each inset square represents its center,
// not the whole cell. Blocked locations have no mark. No target conditions.
export function buildVisionSurface(input:Input):VisionSurface{
 const empty={size:0,samples:[]};
 const source=effectiveVisionProfile(input.profile,input.observerConditions??[],input.system).effective;
 const radius=previewRadius(source,input.grid);
 if(source.blinded||radius===null||![input.observer.x,input.observer.y].every(Number.isFinite))return empty;
 if((source.field?.angle??360)<360&&!Number.isFinite(input.observerRotation))return empty;
 const step=2*radius/SURFACE_SIDE,samples:SurfaceSample[]=[];
 for(let y=0;y<SURFACE_SIDE;y++)for(let x=0;x<SURFACE_SIDE;x++){
  const dx=(x+.5-SURFACE_SIDE/2)*step,dy=(y+.5-SURFACE_SIDE/2)*step;
  if(Math.hypot(dx,dy)>radius)continue;
  const point={x:input.observer.x+dx,y:input.observer.y+dy};
  const field=visionFieldAt(source.field,input.observer,point,input.observerRotation,input.grid);
  if(field==="outsideRange"||field==="outsideAngle")continue;
  const d=diagnoseVision({...input,target:point});
  if(d.result?.visibility==="blocked")continue;
  const color:SurfaceColor=!d.result?"unknown":d.result.visibility!=="clear"?"impaired":d.result.render==="grey"?"grey":d.effective==="bright"?"bright":d.effective==="dim"?"dim":d.effective==="dark"?"dark":"unknown";
  samples.push({point,color});
 }
 return {size:step*.72,samples};
}
