import {MASK_HELPERS} from "./vendor/tempest/render/mask.ts";
import {lightMasks} from "./zoneMasks.ts";
import {lightShader,lightEnergy} from "./lightShader.ts";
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
 float darkness=clamp((1.0-brightness)*(1.0-peak),0.0,1.0);
 return half4(0.0,0.0,0.0,half(darkness));
}`;
}

// This pass emits only light energy. It is composed on DRAWING, below
// native fog; it cannot sample or reconstruct obscured pixels.
export function protectedEmissionShader(lights:ResolvedLight[]){
 const lighting=lightShader(lights);
 return `${lighting.declarations}
${MASK_HELPERS}
${lighting.functions}
half4 main(float2 coord){
 ${lightEnergy(lights)}
 float alpha=max(energy.r,max(energy.g,energy.b));
 return half4(half3(energy),half(alpha));
}`;
}
