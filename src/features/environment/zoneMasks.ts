import {zoneStrokes} from "./zoneModel.ts";
import {maskFunction} from "./vendor/tempest/render/mask.ts";
import type {ZoneScene,EnvironmentZone} from "./zoneModel.ts";
export const LOCAL_KINDS=["rain","snow","fog"] as const;
const product=(terms:string[])=>terms.length?terms.join(" * "):"1.0";
export function partition(zones:EnvironmentZone[],prefix="z"){
 // Stable generated identifiers; never interpolate user names or IDs into SkSL.
 const code=zones.map((z,i)=>maskFunction(prefix+i,zoneStrokes(z),z.feather)).join("\n");
 const base=product(zones.map((_,i)=>"(1.0 - "+prefix+i+"(p))"));
 const weights=zones.map((_,i)=>prefix+i+"(p) * "+product(zones.slice(i+1).map((_,j)=>"(1.0 - "+prefix+(i+j+1)+"(p))")));
 return {code,base,weights};
}
export function weatherMask(state:ZoneScene,local?:"rain"|"snow"|"fog"){
 const zones=state.zones.filter(z=>z.enabled&&z.weather!=="inherit");
 const {code,base,weights}=partition(zones);
 const terms=zones.flatMap((z,i)=>z.weather===local?[weights[i]]:[]);
 const expression=local?terms.length?terms.map(s=>"("+s+")").join(" + "):"0.0":base;
 return code+"\nfloat mask(vec2 p) { return clamp("+expression+", 0.0, 1.0); }";
}
// Build the expensive polygon/brush code once for all weather layers.
export function createWeatherMaskPlan(state:ZoneScene){
 const {code,base,weights}=partition(state.zones.filter(z=>z.enabled&&z.weather!=="inherit"));
 const wrap=(expression:string)=>code+"\nfloat mask(vec2 p) { return clamp("+expression+", 0.0, 1.0); }";
 return {global:wrap(base),local(indices:readonly number[]){
  const terms=weights.filter((_,i)=>indices.includes(i)).map(w=>"("+w+")");
  return wrap(terms.join(" + ")||"0.0");
 }};
}
export function localWeatherMask(state:ZoneScene,indices:readonly number[]){return createWeatherMaskPlan(state).local(indices);}
export const hasLocalWeather=(state:ZoneScene,kind:string)=>state.zones.some(z=>z.enabled&&z.weather===kind);
export function lightMasks(state:ZoneScene){
 const zones=state.zones.filter(z=>z.enabled&&z.light!=="inherit");
 const {code,weights}=partition(zones);
 // For postSksl, the global grade is applied first; disjoint overrides then
 // sample from the original scene using a single custom pass (see solarRenderer).
 return {zones,code,weights};
}
