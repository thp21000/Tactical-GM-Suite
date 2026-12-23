import {MASK_HELPERS} from "./vendor/tempest/render/mask.ts";
import {lightMasks} from "./zoneMasks.ts";
import {lightShader,lightEnergy,LIGHT_RESPONSE_SHADER} from "./lightShader.ts";
import type {ZoneScene} from "./zoneModel.ts";
import type {ResolvedLight} from "./lightModel.ts";
// Ambient attenuation under fog. The emission pass uses SCREEN, not SRC_OVER. Neither can sample,
// restore or copy any pixel of the scene or of another extension's fog.
export function protectedLightingShader(zones:ZoneScene,lights:ResolvedLight[]){
 const {zones:active,code,weights}=lightMasks(zones);
 const lighting=lightShader(lights);
 const overrides=active.map((z,i)=>{
  const brightness=z.light==="dark"?.32:z.light==="dim"?.6:1;
  return "  float w"+i+" = "+weights[i].replace(/\(p\)/g,"(coord)")+";\n  brightness += "+brightness.toFixed(2)+" * w"+i+";\n  total += w"+i+";";
 }).join("\n");
 return `uniform float sun_bright;
${lighting.declarations}
${MASK_HELPERS}
${code}
${lighting.functions}
half4 main(float2 coord) {
 float brightness=0.0;
 float total=0.0;
${overrides}
 brightness+=sun_bright*max(0.0,1.0-total);
 ${lightEnergy(lights)}
 ${LIGHT_RESPONSE_SHADER}
 vec3 response=clamp(vec3(brightness+(1.0-brightness)*peak)+delta,0.0,1.30);
 // HARD_LIGHT with a neutral 0.5 source is identity. Encode only the
 // departure from identity, so unlit daylight is fully transparent.
 vec3 change=response-vec3(1.0);
 float alpha=max(abs(change.r),max(abs(change.g),abs(change.b)));
 vec3 modulation=clamp(vec3(0.5)+0.5*change/max(alpha,0.00001),0.0,1.0);
 return half4(half3(modulation*alpha),half(alpha));
}`;
}

