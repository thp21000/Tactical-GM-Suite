import {SPATIAL_PREVIEW_KINDS} from "./spatialFilterPreviewModel.ts";
import {SPATIAL_QUALITIES} from "./spatialSamplingModel.ts";
export const SPATIAL_GPU_CASES=SPATIAL_PREVIEW_KINDS.flatMap(kind=>SPATIAL_QUALITIES.map(quality=>({kind,quality,intensity:100 as const})));
type Case=typeof SPATIAL_GPU_CASES[number];
export type SpatialMatrixMetrics={cpuMs:number;gpuMs:number;different:number;maxDelta:number;hiddenDifferent:number;zeroDifferent:number};
export type SpatialMatrixRow=Case&({status:"ok";metrics:SpatialMatrixMetrics}|{status:"error"|"unavailable"});
export function spatialMatrixSummary(rows:readonly SpatialMatrixRow[]){
 let exact=0,review=0,failed=0,unavailable=0;
 for(const row of rows){
  if(row.status==="unavailable"){unavailable++;continue;}
  if(row.status!=="ok"){failed++;continue;}
  if(row.metrics.hiddenDifferent!==0||row.metrics.zeroDifferent!==0)failed++;
  else if(row.metrics.different!==0)review++;else exact++;
 }
 return {exact,review,failed,unavailable,completed:rows.length,total:SPATIAL_GPU_CASES.length};
}
// Explicit allowlist; never export pixels, identifiers, browser fingerprint or room data.
export function spatialMatrixReport(rows:readonly SpatialMatrixRow[],version:string,commit:string,setupMs:number|null,now:number){
 const cases=SPATIAL_GPU_CASES.flatMap(c=>{
  const row=rows.find(r=>r.kind===c.kind&&r.quality===c.quality&&r.intensity===c.intensity);
  if(!row)return [];
  if(row.status!=="ok")return [{...c,status:row.status} as SpatialMatrixRow];
  const m=row.metrics;
  return [{...c,status:"ok",metrics:{cpuMs:m.cpuMs,gpuMs:m.gpuMs,different:m.different,maxDelta:m.maxDelta,hiddenDifferent:m.hiddenDifferent,zeroDifferent:m.zeroDifferent}} as SpatialMatrixRow];
 });
 return {schema:1,kind:"synthetic-spatial-webgl-matrix",version,commit,exportedAt:new Date(now).toISOString(),setupMs,summary:spatialMatrixSummary(cases),cases,scope:"synthetic-only",timing:"wall-clock draw and readback"};
}
