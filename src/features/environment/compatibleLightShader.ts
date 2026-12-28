import {lightShader,lightEnergy} from "./lightShader.ts";
import type {ResolvedLight} from "./lightModel.ts";

// Native dynamic fog supplies visibility. This pass only emits colored light.
export function compatibleLightShader(lights:ResolvedLight[],particles=false){
 const lighting=lightShader(lights,particles);
 return `uniform vec2 solarOrigin;
${lighting.declarations}
${lighting.functions}
half4 main(float2 localCoord){
 vec2 coord=localCoord+solarOrigin;
 ${lightEnergy(lights,particles)}
 // Reject zero and invalid fields instead of returning a dark veil.
 if(!(peak>0.0001 && peak<=1.0))return half4(0.0);
 vec3 emitted=clamp(energy+0.18*haloEnergy,0.0,1.0);
 ${particles?"if(fxRadiance.r>=0.0&&fxRadiance.r<=1.0&&fxRadiance.g>=0.0&&fxRadiance.g<=1.0&&fxRadiance.b>=0.0&&fxRadiance.b<=1.0)emitted=clamp(emitted+0.62*fxRadiance,0.0,1.0);":""}
 float maximum=max(emitted.r,max(emitted.g,emitted.b));
 if(!(maximum>0.0001 && maximum<=1.0))return half4(0.0);
 // A bounded colored source-over glow, always premultiplied and never black.
 float alpha=min(0.42,maximum*0.42);
 vec3 color=clamp(emitted/maximum,0.0,1.0);
 return half4(half3(color*alpha),half(alpha));
}`;
}
