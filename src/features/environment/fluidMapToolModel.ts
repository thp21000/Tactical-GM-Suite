import {containsZone,parseZones,type EnvironmentZone,type ZoneScene,type ZonePoint} from "./zoneModel.ts";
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
