import {compatibleLightShader} from "./compatibleLightShader";
import {nativeSolarPasses,nativeAmbientShader,nativeDenseCompositeShader} from "./nativeSolarPasses";
import {boundedSolarCompositor,TRANSPARENT_SOLAR_PROBE,COLOR_SOLAR_PROBE,type SolarCompositor} from "./solarCompositorModel";
import {boundedSolarUniforms,type BoundedSolarPlan} from "./boundedSolarModel";
import type {HeatPlan} from "./heatWeatherModel";
import {renderTelemetry} from "./renderTelemetry";
import {solarRenderMatches,solarRenderVerified,solarUniformsEqual,reusableSolarBounds} from "./solarRenderVerification";
import {ownsRenderItem} from "./environmentRenderOwnership";
import OBR,{buildEffect,isEffect,type Uniform} from "@owlbear-rodeo/sdk";
import {MASK_HELPERS} from "./vendor/tempest/render/mask";
import {lightMasks} from "./zoneMasks";
import {neutralSolarGrade,type SolarGrade} from "./solarModel";
import type {ZoneScene} from "./zoneModel";
import {lightShader,lightUniformValues} from "./lightShader";
import {protectedLightingShader} from "./protectedLightingShader";
import type {ResolvedLight} from "./lightModel";
import {boundedMemo} from "./environmentRenderQueue";
import {activeColorGrade,colorGradeUniforms,COLOR_GRADE_SHADER,COLOR_GRADE_HELPER,type ColorGrade} from "./colorGradeModel";
import {zoneColorPlan,zoneColorGeometryKey,colorZones,zoneColorUniforms} from "./zoneColorGrade";
import {solarZoneKey,lightGeometryKey} from "./environmentRenderInputs";
const shaderMemo=boundedMemo<string>(8);
const OWNER="fr.quentin.tactical-gm-suite/environment/localSolar";
export function clearSolarRenderCache(){shaderMemo.clear();}
export function zoneSolarShader(zones:ZoneScene,lights:ResolvedLight[]=[],color=false,heat?:HeatPlan|null){
 const {zones:active,code,weights}=lightMasks(zones);
 const lighting=lightShader(lights,false,false,true),localColor=zoneColorPlan(zones);
 const overrides=active.map((z,i)=>{
  const brightness=z.light==="dark"?.32:z.light==="dim"?.6:1;
  const tint=z.light==="dark"?"vec3(0.83,0.88,1.0)":"vec3(1.0)";
  const saturation=z.light==="dark"?.6:z.light==="dim"?.85:1;
  return "  float w"+i+" = "+weights[i].replace(/\(p\)/g,"(coord)")+";\n  graded += grade(rgb, "+brightness.toFixed(2)+", "+tint+", "+saturation.toFixed(2)+") * w"+i+";\n  total += w"+i+";";
 }).join("\n");
 return `uniform shader scene;
uniform mat3 view;
uniform float sun_bright;
uniform vec3 sun_tint;
uniform float sun_sat;
${color?"uniform vec4 colorControls;\nuniform vec3 colorTint;\nuniform float colorVignette;\nuniform vec2 colorDetail;\nuniform vec3 colorExtra;\nuniform vec2 size;":""}
${lighting.declarations}
${heat&&!lights.length?"uniform float time;":""}
${heat?.declarations??""}
${localColor.declarations}
${MASK_HELPERS}
${code}
${lighting.functions}
${heat?.functions??""}
${localColor.masks}
${color||localColor.active?COLOR_GRADE_HELPER:""}
${color?COLOR_GRADE_SHADER:""}
vec3 grade(vec3 rgb, float bright, vec3 tint, float sat) {
 return clamp(mix(vec3(dot(rgb, vec3(0.299,0.587,0.114))),rgb,sat)*tint*bright,0.0,1.0);
}
half4 main(float2 coord) {
 vec2 screen = (vec3(coord,1.0)*view).xy;
 ${heat?.apply??""}
 ${heat?"vec2 heatDelta=(vec3(heatCoord,1.0)*view).xy-screen; heatDelta*=min(1.0,6.0/max(length(heatDelta),0.001));":""}
 half4 base = scene.eval(${heat?"screen+heatDelta":"screen"});
 if (base.a <= 0.0) return base;
 vec3 rgb = vec3(base.rgb)/float(base.a);
 vec3 graded=vec3(0.0);
 float total=0.0;
${overrides}
 graded += grade(rgb,sun_bright,sun_tint,sun_sat)*max(0.0,1.0-total);
 ${lighting.apply}
 ${color?"graded=finalColorGrade(graded,screen);":""}
 ${localColor.apply}
 ${color?"vec2 uv=screen/max(size,vec2(1.0))-vec2(0.5); graded*=1.0-colorVignette*smoothstep(0.25,0.70,length(uv));":""}
 return half4(half3(clamp(graded,0.0,1.0))*base.a,base.a);
}`;
}
export async function reconcileSolar(grade:SolarGrade|null,zones:ZoneScene,lights:ResolvedLight[],enabled:boolean,current:()=>boolean,protectedMode=false,colorGrade?:ColorGrade,heat?:HeatPlan|null,bounded?:BoundedSolarPlan|null,compositor:SolarCompositor="map",mapDepth=1){
 renderTelemetry.increment("solar","reconciles");
 if(!current())return;
 const color=activeColorGrade(colorGrade,protectedMode);
 // The protected path can never sample a displaced pixel or restore fog.
 const activeHeat=protectedMode?null:heat;
 const compatible=!!bounded&&(compositor==="map"||compositor==="ambient"||compositor==="particles"||compositor==="advanced");
 const particles=compatible&&(compositor==="particles"||compositor==="advanced"),ambient=compatible&&(compositor==="ambient"||compositor==="advanced");
 const active=enabled&&bounded!==null&&(!compatible||lights.length>0||ambient&&!!grade&&!!bounded?.map)&&(!!activeHeat||colorZones(zones,protectedMode).length>0||color!==null||grade!==null||lights.length>0||zones.zones.some(z=>z.enabled&&z.light!=="inherit"));
 if(!active)clearSolarRenderCache();
 const shaderKey=active?JSON.stringify([protectedMode,!!bounded,compatible,particles,ambient,!!color,solarZoneKey(zones),lightGeometryKey(lights),zoneColorGeometryKey(zones,protectedMode),activeHeat?.key??null]):"";
 const composition=bounded?boundedSolarCompositor(compositor,mapDepth):null;
 const layer=composition?.layer??(protectedMode?"DRAWING":"POST_PROCESS");
 const g=grade??neutralSolarGrade(),lightUniforms=lightUniformValues(lights);
 const uniforms:Uniform[]=[{name:"sun_bright",value:g.brightness},...(protectedMode?[]:[{name:"sun_tint",value:{x:g.tint[0],y:g.tint[1],z:g.tint[2]}},{name:"sun_sat",value:g.saturation}]),...lightUniforms,...(color?colorGradeUniforms(color):[]),...zoneColorUniforms(zones,protectedMode),...(activeHeat?.uniforms??[]),...(bounded?boundedSolarUniforms(bounded):[])];
 const passes:{shader:string;blend:"SRC_OVER";uniforms:Uniform[];z:number;layer:"MAP"|"DRAWING"|"POST_PROCESS";bounded?:BoundedSolarPlan}[]=active?(compatible&&bounded?nativeSolarPasses(bounded,lights,grade,compositor,mapDepth,(sources,withParticles)=>shaderMemo("native:"+JSON.stringify([withParticles,lightGeometryKey(sources)]),()=>compatibleLightShader(sources,withParticles)),sources=>shaderMemo("nativeAmbient:"+lightGeometryKey(sources),()=>nativeAmbientShader(sources)),(sources,withParticles)=>shaderMemo("nativeDense:"+JSON.stringify([withParticles,lightGeometryKey(sources)]),()=>nativeDenseCompositeShader(sources,withParticles))):[{shader:composition?.probe?(compositor==="colorProbe"?COLOR_SOLAR_PROBE:TRANSPARENT_SOLAR_PROBE):shaderMemo("base:"+shaderKey,()=>protectedMode?protectedLightingShader(zones,lights,!!bounded):zoneSolarShader(zones,lights,!!color,activeHeat)),blend:"SRC_OVER" as const,uniforms:composition?.probe?[]:uniforms,z:composition?.z??0,layer,bounded:bounded??undefined}]):[];
 renderTelemetry.increment("solar","reads");
 const items=await OBR.scene.local.getItems(item=>ownsRenderItem(item,"localSolar"));if(!current())return;
 const kept=new Set<string>(),updates=new Map<string,typeof passes[number]>(),add=[];
 for(const pass of passes){
  const existing=items.find(item=>!kept.has(item.id)&&solarRenderMatches(item,pass,protectedMode,false))??items.find(item=>!kept.has(item.id)&&reusableSolarBounds(item,pass,protectedMode));
  if(existing&&isEffect(existing)){
   kept.add(existing.id);if(!solarRenderMatches(existing,pass,protectedMode)||!solarUniformsEqual(existing.uniforms,pass.uniforms))updates.set(existing.id,pass);
  }else{
   const builder=buildEffect().effectType(pass.bounded?"STANDALONE":"VIEWPORT").sksl(pass.shader).position(pass.bounded?.position??{x:0,y:0}).uniforms(pass.uniforms).layer(pass.layer).blendMode(pass.blend).locked(true).disableHit(true).metadata({[OWNER]:true});
   if(pass.bounded)builder.width(pass.bounded.width).height(pass.bounded.height).disableAutoZIndex(true).zIndex(pass.z);
   else if(protectedMode)builder.disableAutoZIndex(true).zIndex(pass.z);
   add.push(builder.build());
  }
 }
 const remove=items.filter(item=>!kept.has(item.id)).map(item=>item.id);
 if(remove.length)await (renderTelemetry.increment("solar","deletes"),OBR.scene.local.deleteItems(remove));
 if(!current())return;
 if(updates.size)await (renderTelemetry.increment("solar","updates"),OBR.scene.local.updateItems([...updates.keys()],items=>{for(const item of items){const pass=updates.get(item.id);if(!current()||!pass||!isEffect(item)||!ownsRenderItem(item,"localSolar"))continue;if(pass.bounded){item.position=pass.bounded.position;item.width=pass.bounded.width;item.height=pass.bounded.height;}item.uniforms=pass.uniforms;}}));
 if(!current())return;
 if(add.length)await (renderTelemetry.increment("solar","adds"),OBR.scene.local.addItems(add));
 if(!current())return;
 const changed=remove.length||updates.size||add.length;
 const actual=changed?(renderTelemetry.increment("solar","reads"),await OBR.scene.local.getItems(item=>ownsRenderItem(item,"localSolar"))):items;
 if(!current())return;
 if(!solarRenderVerified(actual,passes,protectedMode))throw Error("solar render readback mismatch");
 return actual;
}
