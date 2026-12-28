import {compatibleLightShader} from "./compatibleLightShader.ts";
import {lightShader,lightCoverage,lightUniformValues} from "./lightShader.ts";
import {planBoundedSolar,type BoundedSolarPlan} from "./boundedSolarModel.ts";
import type {SolarGrade} from "./solarModel.ts";
import type {ResolvedLight} from "./lightModel.ts";
import type {SolarCompositor} from "./solarCompositorModel.ts";
import {withoutLightFx} from "./lightRenderRecovery.ts";

// Independent map tint. No light calculations, built-in matrix, scene sampler,
// vec4 uniform or opaque black output. The rectangle itself bounds the effect.
export const NATIVE_AMBIENT_SHADER=`uniform vec3 skyRgb;
uniform float skyAlpha;
half4 main(float2 coord){
 float a=clamp(skyAlpha,0.0,0.72);
 return half4(half3(clamp(skyRgb,0.10,1.0)*a),half(a));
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
 return half4(half3(clamp(skyRgb,0.10,1.0)*a),half(a));
}`;
}
export function nativeAmbientColor(grade:SolarGrade|null){
 const clamp=(n:number,min:number,max:number)=>Number.isFinite(n)?Math.max(min,Math.min(max,n)):max;
 const brightness=clamp(grade?.brightness??1,0,1),tint=grade?.tint??[1,1,1];
 const level=0.16+0.34*brightness;
 return {rgb:{x:clamp(tint[0]*level,0.10,1),y:clamp(tint[1]*level,0.10,1),z:clamp(tint[2]*level,0.10,1)},alpha:grade?Math.min(0.72,(1-brightness)*0.95):0};
}
export function nativeSolarPasses(plan:BoundedSolarPlan,lights:ResolvedLight[],grade:SolarGrade|null,mode:SolarCompositor,z:number,shaderFor=compatibleLightShader,ambientShaderFor=nativeAmbientShader){
 const ambient=mode==="ambient"||mode==="advanced",particles=mode==="particles"||mode==="advanced";
 const ambientSources=withoutLightFx(lights),sources=particles?lights:ambientSources;
 const color=nativeAmbientColor(grade),mapPlan=ambient&&plan.map&&color.alpha>0?planBoundedSolar(plan.map,[]):null;
 const common={blend:"SRC_OVER" as const,layer:"MAP" as const};
 // Keep the verified light pass unchanged. The separate ambient pass uses
 // the same source geometry but omits FX to cut soft openings in its tint.
 return [
  ...(mapPlan?[{...common,shader:ambientShaderFor(ambientSources),uniforms:[{name:"skyRgb",value:color.rgb},{name:"skyAlpha",value:color.alpha},...(ambientSources.length?[{name:"solarOrigin",value:mapPlan.position},...lightUniformValues(ambientSources)]:[])],z,bounded:mapPlan}]:[]),
  ...(sources.length?[{...common,shader:shaderFor(sources,particles),uniforms:[{name:"solarOrigin",value:plan.position},...lightUniformValues(sources)],z:z+(mapPlan?1:0),bounded:plan}]:[])
 ];
}
