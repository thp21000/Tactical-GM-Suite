import {lightShader,lightEnergy} from "./lightShader.ts";
import type {ResolvedLight} from "./lightModel.ts";
import type {SolarGrade} from "./solarModel.ts";
import type {BoundedSolarPlan} from "./boundedSolarModel.ts";

// Native dynamic fog already supplies the visibility/darkness mask. This
// optional pass is strictly emissive: never paint black or sample the scene.
// The standalone rectangle has unit scale and zero rotation; an explicit
// origin avoids relying on the host's automatic model-matrix uniform.
export function compatibleLightShader(lights:ResolvedLight[],particles=false,ambient=false){
 const lighting=lightShader(lights,particles);
 return `uniform vec2 solarOrigin;
${ambient?"uniform vec4 ambientColor;\nuniform vec2 ambientMin;\nuniform vec2 ambientMax;":""}
${lighting.declarations}
${lighting.functions}
half4 main(float2 localCoord){
 vec2 coord=localCoord+solarOrigin;
 ${lightEnergy(lights,particles)}
 ${ambient?`// Keep the verified positive light field. Particles add emission only.
 vec3 emitted=vec3(0.0);
 if(peak>0.0001 && peak<=1.0){
  emitted=clamp(energy+0.18*haloEnergy,0.0,1.0);
  ${particles?"if(fxRadiance.r>=0.0&&fxRadiance.r<=1.0&&fxRadiance.g>=0.0&&fxRadiance.g<=1.0&&fxRadiance.b>=0.0&&fxRadiance.b<=1.0)emitted=clamp(emitted+0.62*fxRadiance,0.0,1.0);":""}
 }
 float maximum=max(emitted.r,max(emitted.g,emitted.b));
 vec4 glow=vec4(0.0);
 if(maximum>0.0001 && maximum<=1.0){float a=min(0.42,maximum*0.42);glow=vec4(clamp(emitted/maximum,0.0,1.0)*a,a);}
 ${ambient?`float onMap=step(ambientMin.x,coord.x)*step(ambientMin.y,coord.y)*step(coord.x,ambientMax.x)*step(coord.y,ambientMax.y);
 float a=clamp(ambientColor.a,0.0,0.28)*onMap*(1.0-clamp(peak,0.0,1.0));
 vec4 sky=vec4(clamp(ambientColor.rgb,0.10,1.0)*a,a);
 vec4 result=glow+sky*(1.0-glow.a);
 return half4(result);`:"return half4(glow);"}
 `:`// Reject zero and invalid fields instead of returning a dark veil.
 if(!(peak>0.0001 && peak<=1.0))return half4(0.0);
 vec3 emitted=clamp(energy+0.18*haloEnergy,0.0,1.0);
 ${particles?"if(fxRadiance.r>=0.0&&fxRadiance.r<=1.0&&fxRadiance.g>=0.0&&fxRadiance.g<=1.0&&fxRadiance.b>=0.0&&fxRadiance.b<=1.0)emitted=clamp(emitted+0.62*fxRadiance,0.0,1.0);":""}
 float maximum=max(emitted.r,max(emitted.g,emitted.b));
 if(!(maximum>0.0001 && maximum<=1.0))return half4(0.0);
 // A bounded colored source-over glow, always premultiplied and never black.
 float alpha=min(0.42,maximum*0.42);
 vec3 color=clamp(emitted/maximum,0.0,1.0);
 return half4(half3(color*alpha),half(alpha));`}
}`;
}

// A modest tinted veil rather than a second black darkness mask. No automatic
// matrix, scene sampler, or negative extinction in the native-fog path.
export function compatibleAmbientUniforms(plan:BoundedSolarPlan,grade:SolarGrade|null){
 const clamp=(n:number,min:number,max:number)=>Number.isFinite(n)?Math.max(min,Math.min(max,n)):max;
 const brightness=clamp(grade?.brightness??1,0,1);
 const tint=grade?.tint??[1,1,1];
 const level=0.16+0.34*brightness;
 const alpha=plan.map&&grade?Math.min(0.28,(1-brightness)*0.32):0;
 return [
  {name:"ambientColor",value:{x:clamp(tint[0]*level,0.10,1),y:clamp(tint[1]*level,0.10,1),z:clamp(tint[2]*level,0.10,1),w:alpha}},
  {name:"ambientMin",value:plan.map?.min??{x:0,y:0}},
  {name:"ambientMax",value:plan.map?.max??{x:0,y:0}}
 ];
}
