import {protectFog,type FogCompatibility,type FogIndicators} from "./fogCompatibilityModel.ts";
export const SPATIAL_PREVIEW_KINDS=["thermal","refraction","blur","arcane","chromatic","glitch"] as const;
export type SpatialPreviewKind=typeof SPATIAL_PREVIEW_KINDS[number];
// Fog indicators are useful for deciding what to suppress, never sufficient
// to prove that neighboring source pixels are visible to a player.
export function spatialSceneStatus(mode:FogCompatibility,signals:FogIndicators){
 return !signals.known?"unknown":protectFog(mode,signals)?"protected":"unverified";
}
export function spatialPreviewParameters(kind:SpatialPreviewKind,intensity:number){
 const strength=Number.isFinite(intensity)?Math.max(0,Math.min(100,intensity))/100:0;
 const displacement=kind==="thermal"?8:kind==="refraction"?12:kind==="arcane"?16:kind==="glitch"?10:0;
 return {strength,displacement:displacement*strength,blur:kind==="blur"?3*strength:0,
  chromatic:kind==="chromatic"?3*strength:0,
  frequency:kind==="thermal"?"0.025 0.12":kind==="refraction"?"0.045 0.065":kind==="arcane"?"0.035 0.035":"0.015 0.18"};
}
