import {lightShader,lightEnergy} from "./lightShader.ts";
import type {ResolvedLight} from "./lightModel.ts";

// Native dynamic fog already supplies the visibility/darkness mask. This
// optional pass is strictly emissive: never paint black or sample the scene.
// The standalone rectangle has unit scale and zero rotation; an explicit
// origin avoids relying on the host's automatic model-matrix uniform.
export function compatibleLightShader(lights:ResolvedLight[]){
 const lighting=lightShader(lights);
 return `uniform vec2 solarOrigin;
${lighting.declarations}
${lighting.functions}
half4 main(float2 localCoord){
 vec2 coord=localCoord+solarOrigin;
 ${lightEnergy(lights)}
 // Reject zero and invalid fields instead of returning a dark veil.
 if(!(peak>0.0001 && peak<=1.0))return half4(0.0);
 vec3 emitted=clamp(energy+0.18*haloEnergy,0.0,1.0);
 float maximum=max(emitted.r,max(emitted.g,emitted.b));
 if(!(maximum>0.0001 && maximum<=1.0))return half4(0.0);
 // A bounded colored source-over glow, always premultiplied and never black.
 float alpha=min(0.42,maximum*0.42);
 vec3 color=clamp(emitted/maximum,0.0,1.0);
 return half4(half3(color*alpha),half(alpha));
}`;
}
