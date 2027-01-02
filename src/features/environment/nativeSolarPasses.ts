import {nativeAmbientColor} from "./solarAtmosphereModel.ts";
export {nativeAmbientColor} from "./solarAtmosphereModel.ts";
import {compatibleLightShader} from "./compatibleLightShader.ts";
import {lightShader,lightCoverage,lightUniformValues} from "./lightShader.ts";
import {planBoundedSolar,type BoundedSolarPlan} from "./boundedSolarModel.ts";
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
// Spatially partition a dense ambient pass into disjoint rectangles. Each
// rectangle receives every source that can reach it. Never drop a wall or
// paint ambient twice. Bound the number of local effects to 16 tiles.
export function denseAmbientRegions(plan:BoundedSolarPlan,lights:ResolvedLight[]){
 type Region={bounded:BoundedSolarPlan;sources:ResolvedLight[]};
 const rect=(b:BoundedSolarPlan)=>({x:b.position.x,y:b.position.y,r:b.position.x+b.width,d:b.position.y+b.height});
 const boxes=lights.map(l=>({l,b:planBoundedSolar(null,[l])}));
 const overlap=(a:BoundedSolarPlan,b:BoundedSolarPlan)=>{const u=rect(a),v=rect(b);return u.x<v.r&&v.x<u.r&&u.y<v.d&&v.y<u.d;};
 const pick=(b:BoundedSolarPlan,ls:ResolvedLight[])=>ls.filter(l=>{const box=boxes.find(x=>x.l===l)?.b;return !box||overlap(b,box);});
 const cost=(ls:ResolvedLight[])=>ls.reduce((n,l)=>n+Math.max(1,l.segments.length),0);
 const regions:Region[]=[{bounded:plan,sources:pick(plan,lights)}];
 while(regions.length<16){
  let best:{index:number;parts:Region[];gain:number}|undefined;
  for(const [index,region] of regions.entries()){
   const b=region.bounded,ls=region.sources,work=cost(ls);
   if(ls.length<2||work<=DENSE_LIGHT_WALLS)continue;
   const a=rect(b);
   for(const axis of ["x","y"] as const){
    const cuts=new Set<number>();
    for(const l of ls){const box=boxes.find(x=>x.l===l)?.b;if(box){const q=rect(box);cuts.add(q[axis]);cuts.add(axis==="x"?q.r:q.d);}}
    for(const cut of cuts){
     const extent=axis==="x"?b.width:b.height,offset=cut-b.position[axis];
     if(offset<=0||offset>=extent)continue;
     const first={...b,...(axis==="x"?{width:offset}:{height:offset})};
     const second={...b,position:{...b.position,[axis]:cut},...(axis==="x"?{width:extent-offset}:{height:extent-offset})};
     const one=pick(first,ls),two=pick(second,ls);
     const gain=work*b.width*b.height-cost(one)*first.width*first.height-cost(two)*second.width*second.height;
     if(gain>0&&(!best||gain>best.gain))best={index,gain,parts:[{bounded:first,sources:one},{bounded:second,sources:two}]};
    }
   }
  }
  if(!best)break;
  regions.splice(best.index,1,...best.parts);
 }
 return regions;
}
export function nativeSolarPasses(plan:BoundedSolarPlan,lights:ResolvedLight[],grade:SolarGrade|null,mode:SolarCompositor,z:number,shaderFor=compatibleLightShader,ambientShaderFor=nativeAmbientShader){
 const ambient=mode==="ambient"||mode==="advanced",particles=mode==="particles"||mode==="advanced";
 const ambientSources=withoutLightFx(lights),sources=particles?lights:ambientSources;
 const color=nativeAmbientColor(grade),mapPlan=ambient&&plan.map&&color.alpha>0?planBoundedSolar(plan.map,[]):null;
 const dense=sources.length>1&&sources.reduce((n,l)=>n+l.segments.length,0)>DENSE_LIGHT_WALLS;
 const emissionGroups=dense?sources.map(l=>[l]):[sources];
 const regions=mapPlan?(dense?denseAmbientRegions(mapPlan,ambientSources):[{bounded:mapPlan,sources:ambientSources}]):[];
 const common={blend:"SRC_OVER" as const,layer:"MAP" as const};
 // Keep the verified light pass unchanged. The separate ambient pass uses
 // the same source geometry but omits FX to cut soft openings in its tint.
 return [
  ...regions.map(({bounded,sources:local})=>({...common,shader:ambientShaderFor(local),uniforms:[{name:"skyRgb",value:color.rgb},{name:"skyAlpha",value:color.alpha},...(local.length?[{name:"solarOrigin",value:bounded.position},...lightUniformValues(local)]:[])],z,bounded})),
  ...emissionGroups.flatMap((group,i)=>{const bounded=planBoundedSolar(null,group);return bounded?[{...common,shader:shaderFor(group,particles),uniforms:[{name:"solarOrigin",value:bounded.position},...lightUniformValues(group)],z:z+(mapPlan?1:0)+i,bounded}]:[];})
 ];
}
