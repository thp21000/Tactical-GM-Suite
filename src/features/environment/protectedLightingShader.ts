import {MASK_HELPERS} from "./vendor/tempest/render/mask.ts";
import {lightMasks} from "./zoneMasks.ts";
import {lightShader,lightEnergy,lightCoverage,LIGHT_RESPONSE_SHADER} from "./lightShader.ts";
import type {ZoneScene} from "./zoneModel.ts";
import type {ResolvedLight} from "./lightModel.ts";
// Single premultiplied SRC_OVER overlay below fog; never sample or restore scene pixels.
export function protectedLightingShader(zones:ZoneScene,lights:ResolvedLight[],bounded=false){
 const {zones:active,code,weights}=lightMasks(zones);
 const lighting=lightShader(lights,false,false,true);
 const overrides=active.map((z,i)=>{
  const brightness=z.light==="dark"?.32:z.light==="dim"?.6:1;
  return "  float w"+i+" = "+weights[i].replace(/\(p\)/g,"(coord)")+";\n  brightness += "+brightness.toFixed(2)+" * w"+i+";\n  total += w"+i+";";
 }).join("\n");
 return `uniform float sun_bright;
${bounded?"uniform mat3 model;\nuniform float mapPresent;\nuniform vec2 mapMin;\nuniform vec2 mapMax;":""}
${lighting.declarations}
${MASK_HELPERS}
${code}
${lighting.functions}
half4 main(float2 ${bounded?"localCoord":"coord"}) {
 ${bounded?"vec2 coord=(vec3(localCoord,1.0)*model).xy;":""}
 float brightness=0.0;
 float total=0.0;
${overrides}
 brightness+=sun_bright*max(0.0,1.0-total);
 ${lightEnergy(lights)}
 ${lights.length?lightCoverage(lights,"reliefLight"):""}
 ${LIGHT_RESPONSE_SHADER}
 // Native fog supplies visibility; this overlay supplies only appearance.
 // Use normal alpha compositing rather than destination-dependent HARD_LIGHT
 // on the host's intermediate scene/fog surfaces.
 float illuminated=clamp(brightness+(1.0-brightness)*${lights.length?"max(peak,smoothstep(0.0,0.75,coverage))":"peak"},0.0,1.0);
 float absorption=clamp(fxExtinction,0.0,1.0)*${lights.length?"mix(0.42,0.12,smoothstep(0.0,0.75,coverage))":"0.42"};
 float transmission=clamp(max(illuminated-absorption,brightness*0.65),0.18,1.0);
 float darkness=1.0-transmission;
 ${bounded?"float onMap=mapPresent*step(mapMin.x,coord.x)*step(mapMin.y,coord.y)*step(coord.x,mapMax.x)*step(coord.y,mapMax.y); darkness*=onMap;":""}
 vec3 glow=clamp(max(delta,vec3(0.0)),0.0,0.30);
 float glowAlpha=max(glow.r,max(glow.g,glow.b));
 // Premultiplied color cannot exceed alpha. A fully lit neutral pixel is
 // transparent and even the darkest overlay preserves underlying texture.
 float alpha=max(darkness,glowAlpha);
 return half4(half3(glow),half(alpha));
}`;
}

