import {MASK_HELPERS} from "./vendor/tempest/render/mask.ts";
import {lightMasks} from "./zoneMasks.ts";
import {lightShader} from "./lightShader.ts";
import type {ZoneScene} from "./zoneModel.ts";
import type {ResolvedLight} from "./lightModel.ts";
// This shader produces a premultiplied darkness and colored glow overlay under fog. It cannot sample,
// restore or copy any pixel of the scene or of another extension's fog.
export function protectedLightingShader(zones:ZoneScene,lights:ResolvedLight[]){
 const {zones:active,code,weights}=lightMasks(zones);
 const lighting=lightShader(lights);
 const overrides=active.map((z,i)=>{
  const brightness=z.light==="dark"?.32:z.light==="dim"?.6:1;
  return "  float w"+i+" = "+weights[i].replace(/\(p\)/g,"(coord)")+";\n  brightness += "+brightness.toFixed(2)+" * w"+i+";\n  total += w"+i+";";
 }).join("\n");
 const peak=lights.map((_,i)=>"  float glow"+i+"=light"+i+"(coord); peak=max(peak,glow"+i+"); tintSum+=lc"+i+".rgb*glow"+i+"; totalGlow+=glow"+i+"; glowPeak=max(glowPeak,glow"+i+"*(0.30+0.20*lm"+i+".z));").join("\n");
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
 float peak=0.0; vec3 tintSum=vec3(0.0); float totalGlow=0.0; float glowPeak=0.0;
${peak}
 float darkness=clamp((1.0-brightness)*(1.0-peak),0.0,1.0);
 float glow=clamp(glowPeak,0.0,0.50);
 vec3 tint=clamp(tintSum/max(totalGlow,0.00001),0.0,1.0);
 float alpha=darkness+(1.0-darkness)*glow;
 return half4(half3(tint*glow),half(alpha));
}`;
}
