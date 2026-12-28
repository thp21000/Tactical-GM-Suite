// Device-local diagnostic. Never changes the scene's native visibility.
export const LOCAL_SOLAR_COMPOSITOR="fr.quentin.tactical-gm-suite/environment/solarCompositor";
export const SOLAR_COMPOSITORS=["map","mapProbe","drawingProbe"] as const;
export type SolarCompositor=typeof SOLAR_COMPOSITORS[number];
export function solarCompositorOf(raw:unknown):SolarCompositor{
 return raw==="mapProbe"||raw==="drawingProbe"?raw:"map";
}
export function readSolarCompositor(){
 try{return solarCompositorOf(localStorage.getItem(LOCAL_SOLAR_COMPOSITOR));}catch{return "map" as const;}
}
export function writeSolarCompositor(value:SolarCompositor){
 try{localStorage.setItem(LOCAL_SOLAR_COMPOSITOR,value);return readSolarCompositor()===value;}catch{return false;}
}
export function boundedSolarCompositor(mode:SolarCompositor,mapDepth:number){
 return {layer:mode==="drawingProbe"?"DRAWING" as const:"MAP" as const,z:mode==="drawingProbe"?0:mapDepth,probe:mode!=="map"};
}
// Entirely transparent, no uniforms, no scene sampling and no light math.
// If this alone causes a black cutout the effect's existence/layer, rather
// than the lighting equations, is implicated.
export const TRANSPARENT_SOLAR_PROBE="half4 main(float2 coord){return half4(0.0);}";
export function mapOverlayDepth(depths:readonly number[]){
 const finite=depths.filter(Number.isFinite);
 return (finite.length?Math.max(...finite):0)+1;
}
