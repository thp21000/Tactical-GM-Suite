import {nativeAmbientColor} from "./solarAtmosphereModel.ts";
export {nativeAmbientColor} from "./solarAtmosphereModel.ts";
import {compatibleLightShader} from "./compatibleLightShader.ts";
import {lightShader,lightCoverage,lightEnergy,lightPairedFields,lightUniformValues} from "./lightShader.ts";
import {planBoundedSolar,boundedSolarUniforms,type BoundedSolarPlan} from "./boundedSolarModel.ts";
import type {SolarGrade} from "./solarModel.ts";
import type {ResolvedLight} from "./lightModel.ts";
import type {SolarCompositor} from "./solarCompositorModel.ts";
import {withoutLightFx} from "./lightRenderRecovery.ts";
import {DENSE_LIGHT_WALLS} from "./lightModel.ts";

// Independent map tint. No light calculations, built-in matrix, scene sampler,
// vec4 uniform or opaque black output. The rectangle itself bounds the effect.
export const NATIVE_AMBIENT_SHADER=`uniform vec3 skyRgb;
uniform float skyAlpha;
half4 main(float2 coord){
 float a=clamp(skyAlpha,0.0,0.72);
 return half4(half3(clamp(skyRgb,0.015,1.0)*a),half(a));
}`;
// The ambient mask remains a separate source-over pass. At full light it
// becomes transparent, revealing the original map instead of painting a
// colored approximation of the texture. No fog or scene sampling.
export function nativeAmbientShader(lights:ResolvedLight[]){
 if(!lights.length)return NATIVE_AMBIENT_SHADER;
 const sources=withoutLightFx(lights),lighting=lightShader(sources,false,true);
 return `uniform vec3 skyRgb;
uniform float skyAlpha;
uniform vec2 solarOrigin;
${lighting.declarations}
${lighting.functions}
half4 main(float2 localCoord){
 vec2 coord=localCoord+solarOrigin;
 ${lightCoverage(sources)}
 float relief=smoothstep(0.0,0.75,coverage);
 float a=clamp(skyAlpha,0.0,0.72)*(1.0-relief);
 return half4(half3(clamp(skyRgb,0.015,1.0)*a),half(a));
}`;
}
// Dense scenes must not stack independent MAP surfaces over the same pixel:
// some host fog/GPU combinations replace the map texture with flat glow.
// Compose tint and emission mathematically in one premultiplied effect.
// No scene sampling, model matrix, opaque black, or change to native fog.
export function nativeDenseCompositeShader(sources:ResolvedLight[],particles:boolean,sharedFields=true){
 const lighting=lightShader(sources,particles,false,true,sharedFields);
 return `uniform vec3 skyRgb;
uniform float skyAlpha;
uniform float mapPresent;
uniform vec2 mapMin;
uniform vec2 mapMax;
uniform vec2 solarOrigin;
${lighting.declarations}
${lighting.functions}
half4 main(float2 localCoord){
 vec2 coord=localCoord+solarOrigin;
 ${sharedFields?lightPairedFields(sources):""}
 ${lightEnergy(sources,particles,sharedFields)}
 ${lightCoverage(sources,"reliefLight",sharedFields)}
 float onMap=mapPresent*step(mapMin.x,coord.x)*step(mapMin.y,coord.y)*step(coord.x,mapMax.x)*step(coord.y,mapMax.y);
 float relief=smoothstep(0.0,0.75,coverage);
 float shade=clamp(skyAlpha,0.0,0.72)*(1.0-relief)*onMap;
 vec3 emitted=clamp(energy+0.18*haloEnergy,0.0,1.0);
 ${particles?"if(fxRadiance.r>=0.0&&fxRadiance.r<=1.0&&fxRadiance.g>=0.0&&fxRadiance.g<=1.0&&fxRadiance.b>=0.0&&fxRadiance.b<=1.0)emitted=clamp(emitted+0.62*fxRadiance,0.0,1.0);":""}
 float maximum=max(emitted.r,max(emitted.g,emitted.b));
 float glow=0.0; vec3 rgb=vec3(0.0);
 if(peak>0.0001&&peak<=1.0&&maximum>0.0001&&maximum<=1.0){glow=min(0.42,maximum*0.42);rgb=clamp(emitted/maximum,0.0,1.0)*glow;}
 float alpha=glow+shade*(1.0-glow);
 return half4(half3(rgb+clamp(skyRgb,0.015,1.0)*shade*(1.0-glow)),half(alpha));
}`;
}
export function nativeSolarPasses(plan:BoundedSolarPlan,lights:ResolvedLight[],grade:SolarGrade|null,mode:SolarCompositor,z:number,shaderFor=compatibleLightShader,ambientShaderFor=nativeAmbientShader,compositeShaderFor=nativeDenseCompositeShader){
 const ambient=mode==="ambient"||mode==="advanced",particles=mode==="particles"||mode==="advanced";
 const ambientSources=withoutLightFx(lights),sources=particles?lights:ambientSources;
 const color=nativeAmbientColor(grade),mapPlan=ambient&&plan.map&&color.alpha>0?planBoundedSolar(plan.map,[]):null;
 const dense=sources.length>1&&sources.reduce((n,l)=>n+l.segments.length,0)>DENSE_LIGHT_WALLS;
 const common={blend:"SRC_OVER" as const,layer:"MAP" as const};
 if(dense&&mapPlan){
  return [{...common,shader:compositeShaderFor(sources,particles),uniforms:[{name:"skyRgb",value:color.rgb},{name:"skyAlpha",value:color.alpha},...boundedSolarUniforms(plan),{name:"solarOrigin",value:plan.position},...lightUniformValues(sources)],z,bounded:plan}];
 }
 const emissionPlan=planBoundedSolar(null,sources);
 // Keep the verified light pass unchanged. The separate ambient pass uses
 // the same source geometry but omits FX to cut soft openings in its tint.
 return [
  ...(mapPlan?[{...common,shader:ambientShaderFor(ambientSources),uniforms:[{name:"skyRgb",value:color.rgb},{name:"skyAlpha",value:color.alpha},...(ambientSources.length?[{name:"solarOrigin",value:mapPlan.position},...lightUniformValues(ambientSources)]:[])],z,bounded:mapPlan}]:[]),
  ...(emissionPlan?[{...common,shader:shaderFor(sources,particles),uniforms:[{name:"solarOrigin",value:emissionPlan.position},...lightUniformValues(sources)],z:z+(mapPlan?1:0),bounded:emissionPlan}]:[])
 ];
}
