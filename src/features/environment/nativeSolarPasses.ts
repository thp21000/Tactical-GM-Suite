import {compatibleLightShader} from "./compatibleLightShader.ts";
import {lightUniformValues} from "./lightShader.ts";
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
 float a=clamp(skyAlpha,0.0,0.28);
 return half4(half3(clamp(skyRgb,0.10,1.0)*a),half(a));
}`;
export function nativeAmbientColor(grade:SolarGrade|null){
 const clamp=(n:number,min:number,max:number)=>Number.isFinite(n)?Math.max(min,Math.min(max,n)):max;
 const brightness=clamp(grade?.brightness??1,0,1),tint=grade?.tint??[1,1,1];
 const level=0.16+0.34*brightness;
 return {rgb:{x:clamp(tint[0]*level,0.10,1),y:clamp(tint[1]*level,0.10,1),z:clamp(tint[2]*level,0.10,1)},alpha:grade?Math.min(0.28,(1-brightness)*0.32):0};
}
export function nativeSolarPasses(plan:BoundedSolarPlan,lights:ResolvedLight[],grade:SolarGrade|null,mode:SolarCompositor,z:number,shaderFor=compatibleLightShader){
 const ambient=mode==="ambient"||mode==="advanced",particles=mode==="particles"||mode==="advanced";
 const sources=particles?lights:withoutLightFx(lights);
 const color=nativeAmbientColor(grade),mapPlan=ambient&&plan.map&&color.alpha>0?planBoundedSolar(plan.map,[]):null;
 const common={blend:"SRC_OVER" as const,layer:"MAP" as const};
 // Preserve the exact working light shader and uniforms even when ambient is
 // enabled. Draw the separate, modest tint underneath the glows.
 return [
  ...(mapPlan?[{...common,shader:NATIVE_AMBIENT_SHADER,uniforms:[{name:"skyRgb",value:color.rgb},{name:"skyAlpha",value:color.alpha}],z,bounded:mapPlan}]:[]),
  ...(sources.length?[{...common,shader:shaderFor(sources,particles),uniforms:[{name:"solarOrigin",value:plan.position},...lightUniformValues(sources)],z:z+(mapPlan?1:0),bounded:plan}]:[])
 ];
}
