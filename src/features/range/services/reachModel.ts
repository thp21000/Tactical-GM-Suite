import type {RangeGridInfo,RangeMeasurement} from "../rangeTypes";
import {unitToPixels,validDpi} from "./rangeUnits.ts";
export type ReachObject={id:string;name:string;meters:number|"contact";description:string};
export type EquippedReach=ReachObject&{show:boolean};
export type ReachCategory={id:string;name:string;objects:ReachObject[]};
export const FIST:EquippedReach={id:"builtin-fist",name:"Poing",meters:"contact",description:"",show:false};
export const FACTOR_COLORS=["#56d98b","#a9dc55","#f2d35a","#ff9f43","#f26969","#ba8cff"];
export function normalizeReachObject(raw:unknown):ReachObject|undefined{
 if(!raw||typeof raw!=="object")return undefined;
 const p=raw as Partial<ReachObject>;
 if(typeof p.id!=="string"||!p.id||p.id.length>128||p.id===FIST.id||typeof p.name!=="string"||!p.name.trim()||!(p.meters==="contact"||typeof p.meters==="number"&&Number.isFinite(p.meters)&&p.meters>0&&p.meters<=100000))return undefined;
 return {id:p.id,name:p.name.trim().slice(0,100),meters:p.meters,description:typeof p.description==="string"?p.description.slice(0,2000):""};
}
export function normalizeReachLibrary(raw:unknown):ReachCategory[]{
 if(!Array.isArray(raw))return [];
 const categories:ReachCategory[]=[],ids=new Set<string>(),objects=new Set<string>();
 for(const c of raw.slice(0,100)){
  if(!c||typeof c.id!=="string"||!c.id||c.id.length>128||ids.has(c.id)||typeof c.name!=="string"||!c.name.trim())continue;
  ids.add(c.id);
  const items:ReachObject[]=[];
  for(const entry of Array.isArray(c.objects)?c.objects.slice(0,200):[]){
   const obj=normalizeReachObject(entry);if(!obj||objects.has(obj.id))continue;
   objects.add(obj.id);items.push(obj);
  }
  categories.push({id:c.id,name:c.name.trim().slice(0,100),objects:items});
 }
 return categories;
}
export function normalizeEquippedReach(raw:unknown):EquippedReach[]{
 const list=Array.isArray(raw)?raw:[],fist=list.find(x=>x?.id===FIST.id);
 const result:EquippedReach[]=[{...FIST,show:fist?.show===true}],ids=new Set([FIST.id]);
 for(const entry of list.slice(0,100)){
  const obj=normalizeReachObject(entry);if(!obj||ids.has(obj.id))continue;
  ids.add(obj.id);result.push({...obj,show:entry.show===true});
 }
 return result;
}
export function reachIncrementPixels(obj:ReachObject,grid:RangeGridInfo):number|undefined{
 // Contact is one game square (5 ft / 1.5 m convention), not an SI conversion.
 return obj.meters==="contact"?(validDpi(grid.dpi)?grid.dpi:undefined):unitToPixels(obj.meters,"meters",grid);
}
export function reachFactors(obj:ReachObject,grid:RangeGridInfo){
 const increment=reachIncrementPixels(obj,grid);
 if(increment===undefined||!Number.isFinite(increment)||increment<=0)return [];
 return Array.from({length:obj.meters==="contact"?1:6},(_,i)=>({factor:i+1,radius:increment*(i+1),penalty:i===0?0:-2*i,color:FACTOR_COLORS[i],meters:obj.meters==="contact"?1.5:obj.meters*(i+1)}));
}
export function classifyReach(obj:ReachObject,m:Pick<RangeMeasurement,"distancePixels"|"usedCenterFallback">,grid:RangeGridInfo){
 const factors=reachFactors(obj,grid);
 if(!factors.length||m.usedCenterFallback||!Number.isFinite(m.distancePixels)||m.distancePixels<0)return {status:"unknown" as const};
 const factor=factors.find(f=>m.distancePixels<=f.radius+1e-8);
 return factor?{status:"in-range" as const,...factor}:{status:"out-of-range" as const};
}
