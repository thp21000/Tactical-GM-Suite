import {containsZone,parseZones,type EnvironmentZone,type ZoneScene,type ZonePoint} from "./zoneModel.ts";
import {makeFluidPolygon} from "./fluidPolygonModel.ts";
import {isLiquid} from "./environmentFxModel.ts";
import {MAX_FLUID_FEATURES,parseFluidFeatures,type FluidFeature} from "./fluidFeatureModel.ts";
export const FLUID_MAP_KINDS=["source","rock","mask"] as const;
export const FLUID_MAP_COLORS={source:"#58c8ec",rock:"#9da2aa",mask:"#e66a66"} as const;
export function canPlaceFluidFeature(zone:EnvironmentZone|undefined){
 return !!zone?.enabled&&!!zone.fx&&isLiquid(zone.fx.fluid)&&(zone.fx.features?.length??0)<MAX_FLUID_FEATURES;
}
// Center must be inside the painted zone, not an erased hole. Radius can
// cross the edge; existing shader masks clip the liquid itself.
export function fluidFeatureFromDrag(zone:EnvironmentZone,kind:FluidFeature["kind"],center:ZonePoint,edge:ZonePoint):FluidFeature|null{
 if(!canPlaceFluidFeature(zone)||!containsZone(zone,center))return null;
 const r=Math.hypot(edge.x-center.x,edge.y-center.y);
 return parseFluidFeatures([{kind,x:center.x,y:center.y,r,strength:kind==="mask"?0:65,...(kind==="rock"?{bend:50,wake:60}:{})}])?.[0]??null;
}
export function appendMapFluidFeature(state:ZoneScene,expected:EnvironmentZone,kind:FluidFeature["kind"],center:ZonePoint,edge:ZonePoint):ZoneScene|null{
 const zone=state.zones.find(z=>z.id===expected.id);
 if(!zone||JSON.stringify(zone)!==JSON.stringify(expected)||!zone.fx)return null;
 const feature=fluidFeatureFromDrag(zone,kind,center,edge);if(!feature)return null;
 const next=parseZones({...state,zones:state.zones.map(z=>z.id===zone.id?{...z,fx:{...zone.fx,features:[...(zone.fx!.features??[]),feature]}}:z)});
 return next.zones.length===state.zones.length?next:null;
}

export function editableFluidFeatures(zone:EnvironmentZone|undefined):readonly FluidFeature[]{
 return zone?.enabled&&zone.fx&&isLiquid(zone.fx.fluid)?zone.fx.features??[]:[];
}
export type FluidHandle={index:number;kind:"move"|"resize";point:ZonePoint};
export function fluidHandles(zone:EnvironmentZone|undefined):FluidHandle[]{
 return editableFluidFeatures(zone).flatMap((f,index)=>[
  {index,kind:"move" as const,point:{x:f.x,y:f.y}},
  {index,kind:"resize" as const,point:{x:f.x+f.r,y:f.y}}
 ]);
}
export function hitFluidHandle(zone:EnvironmentZone|undefined,point:ZonePoint,tolerance:number):FluidHandle|null{
 if(!Number.isFinite(tolerance)||tolerance<=0)return null;
 let best:FluidHandle|null=null,distance=tolerance;
 for(const h of fluidHandles(zone)){const d=Math.hypot(point.x-h.point.x,point.y-h.point.y);if(d<=distance&&(!best||d<distance)){best=h;distance=d;}}
 return best;
}
export function dragFluidFeature(zone:EnvironmentZone,index:number,kind:FluidHandle["kind"],start:ZonePoint,end:ZonePoint):FluidFeature|null{
 const f=editableFluidFeatures(zone)[index];if(!f)return null;
 const next=kind==="move"?{...f,x:f.x+end.x-start.x,y:f.y+end.y-start.y}:{...f,r:Math.hypot(end.x-f.x,end.y-f.y)};
 if(kind==="move"&&!containsZone(zone,next))return null;
 return parseFluidFeatures([next])?.[0]??null;
}
export function editMapFluidFeature(state:ZoneScene,expected:EnvironmentZone,index:number,replacement:FluidFeature|null):ZoneScene|null{
 const zone=state.zones.find(z=>z.id===expected.id);
 if(!zone||JSON.stringify(zone)!==JSON.stringify(expected)||!zone.fx||!Number.isInteger(index))return null;
 const features=editableFluidFeatures(zone),original=features[index];if(!original)return null;
 if(replacement&&(replacement.kind!==original.kind||(!containsZone(zone,replacement)&&(replacement.x!==original.x||replacement.y!==original.y))))return null;
 const parsed=parseFluidFeatures(replacement?features.map((f,i)=>i===index?replacement:f):features.filter((_,i)=>i!==index));
 if(!parsed)return null;
 const next=parseZones({...state,zones:state.zones.map(z=>z.id===zone.id?{...z,fx:{...zone.fx,features:parsed.length?parsed:undefined}}:z)});
 return next.zones.length===state.zones.length?next:null;
}

export function polygonFluidFeature(zone:EnvironmentZone,kind:"rock"|"mask",points:readonly ZonePoint[]):FluidFeature|null{
 if(!canPlaceFluidFeature(zone))return null;
 const geometry=makeFluidPolygon(points);
 if(!geometry||!containsZone(zone,geometry))return null;
 return parseFluidFeatures([{...geometry,kind,strength:kind==="rock"?65:0,...(kind==="rock"?{bend:50,wake:60}:{})}])?.[0]??null;
}
export function appendPolygonFluidFeature(state:ZoneScene,expected:EnvironmentZone,kind:"rock"|"mask",points:readonly ZonePoint[]):ZoneScene|null{
 const zone=state.zones.find(z=>z.id===expected.id);
 if(!zone?.fx||JSON.stringify(zone)!==JSON.stringify(expected))return null;
 const feature=polygonFluidFeature(zone,kind,points);if(!feature)return null;
 const next=parseZones({...state,zones:state.zones.map(z=>z.id===zone.id?{...z,fx:{...zone.fx,features:[...(zone.fx!.features??[]),feature]}}:z)});
 return next.zones.length===state.zones.length?next:null;
}
