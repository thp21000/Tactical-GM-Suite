import {MASK_HELPERS} from "./vendor/tempest/render/mask.ts";
import {lightMasks} from "./zoneMasks.ts";
import {lightShader,lightEnergy,LIGHT_RESPONSE_SHADER} from "./lightShader.ts";
import type {ZoneScene} from "./zoneModel.ts";
import type {ResolvedLight} from "./lightModel.ts";
// Single HARD_LIGHT modulation below fog; never sample or restore scene pixels.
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
 // Ordinary chromatic light must not subtract its own illumination.
 // Only intentional particle extinction may darken the illuminated baseline.
 float illuminated=clamp(brightness+(1.0-brightness)*peak,0.0,1.0);
 float absorption=clamp(fxExtinction,0.0,1.0)*0.42;
 vec3 response=clamp(vec3(illuminated)+max(delta,vec3(-absorption)),0.0,1.30);
 response=max(response,vec3(clamp(brightness,0.0,1.0)*0.65));
 // HARD_LIGHT with a neutral 0.5 source is identity. Encode only the
 // departure from identity, so unlit daylight is fully transparent.
 vec3 change=response-vec3(1.0);
 float alpha=max(abs(change.r),max(abs(change.g),abs(change.b)));
 vec3 modulation=clamp(vec3(0.5)+0.5*change/max(alpha,0.00001),0.0,1.0);
 return half4(half3(modulation*alpha),half(alpha));
}`;
}

