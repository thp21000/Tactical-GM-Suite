import type {WeatherKind,WeatherQuality} from "./weatherSceneModel.ts";
type Tier=Exclude<WeatherQuality,"off">;
// Light-producing effects remain legible on modest devices. More effects
// reduce internal particle depth, not the number of enabled effects.
export function weatherDensityFactor(kind:WeatherKind,quality:Tier){
 const luminous=kind==="sunrays"||kind==="lightning"||kind==="fireflies"||kind==="stars"||kind==="embers";
 return luminous?{low:.65,medium:.85,high:1}[quality]:{low:.45,medium:.75,high:1}[quality];
}
export function weatherParticleDepth(quality:Tier,count:number){
 const depth={low:1,medium:2,high:3}[quality];
 return Math.min(depth,count>10?1:count>6?2:3);
}
