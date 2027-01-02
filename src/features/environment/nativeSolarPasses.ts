import {nativeAmbientColor} from "./solarAtmosphereModel.ts";
export {nativeAmbientColor} from "./solarAtmosphereModel.ts";
import {compatibleLightShader} from "./compatibleLightShader.ts";
import {lightShader,lightCoverage,lightEnergy,lightPairedFields,lightUniformValues} from "./lightShader.ts";
import {planBoundedSolar,boundedSolarUniforms,type BoundedSolarPlan} from "./boundedSolarModel.ts";
import type {SolarGrade} from "./solarModel.ts";
import type {ResolvedLight,LightPoint,LightWall} from "./lightModel.ts";
import type {SolarCompositor} from "./solarCompositorModel.ts";
import {withoutLightFx} from "./lightRenderRecovery.ts";
import {DENSE_LIGHT_WALLS} from "./lightModel.ts";
import {lightCullRadius} from "./lightSpatialCulling.ts";
import {wallSlots} from "./lightWallUniforms.ts";
import {activeLightEffects} from "./lightFxModel.ts";
import {compactNativeHardWalls} from "./lightHardOcclusion.ts";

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
// Dense scenes must not stack independent MAP surfaces over the same pixel:
// some host fog/GPU combinations replace the map texture with flat glow.
// Compose tint and emission mathematically in one premultiplied effect.
// No scene sampling, model matrix, opaque black, or change to native fog.
export function nativeDenseCompositeShader(sources:ResolvedLight[],particles:boolean,sharedFields=true){
 const lighting=lightShader(sources,particles,false,true,sharedFields);
 return `uniform vec3 skyRgb;
uniform float skyAlpha;
uniform float mapPresent;
uniform vec2 mapMin;
uniform vec2 mapMax;
uniform vec2 solarOrigin;
${lighting.declarations}
${lighting.functions}
half4 main(float2 localCoord){
 vec2 coord=localCoord+solarOrigin;
 ${sharedFields?lightPairedFields(sources):""}
 ${lightEnergy(sources,particles,sharedFields)}
 ${lightCoverage(sources,"reliefLight",sharedFields)}
 float onMap=mapPresent*step(mapMin.x,coord.x)*step(mapMin.y,coord.y)*step(coord.x,mapMax.x)*step(coord.y,mapMax.y);
 float relief=smoothstep(0.0,0.75,coverage);
 float shade=clamp(skyAlpha,0.0,0.72)*(1.0-relief)*onMap;
 vec3 emitted=clamp(energy+0.18*haloEnergy,0.0,1.0);
 ${particles?"if(fxRadiance.r>=0.0&&fxRadiance.r<=1.0&&fxRadiance.g>=0.0&&fxRadiance.g<=1.0&&fxRadiance.b>=0.0&&fxRadiance.b<=1.0)emitted=clamp(emitted+0.62*fxRadiance,0.0,1.0);":""}
 float maximum=max(emitted.r,max(emitted.g,emitted.b));
 float glow=0.0; vec3 rgb=vec3(0.0);
 if(peak>0.0001&&peak<=1.0&&maximum>0.0001&&maximum<=1.0){glow=min(0.42,maximum*0.42);rgb=clamp(emitted/maximum,0.0,1.0)*glow;}
 float alpha=glow+shade*(1.0-glow);
 return half4(half3(rgb+clamp(skyRgb,0.015,1.0)*shade*(1.0-glow)),half(alpha));
}`;
}

// CPU spatial planning for dense scenes. Each pixel belongs to exactly one
// composite rectangle, never to separate overlapping ambient/glow surfaces.
// Keep a source whenever its conservative envelope can reach the rectangle.
// Hard point-source rays cannot intersect a wall outside the bounding box
// of their origin and destination rectangle. Soft shadows and extended
// origins retain their complete geometry.
export type DenseSolarRegion={bounded:BoundedSolarPlan;sources:ResolvedLight[]};
const regionRect=(b:BoundedSolarPlan)=>({x:b.position.x,y:b.position.y,r:b.position.x+b.width,d:b.position.y+b.height});

// The ray corridor is the convex hull of the point source and the region.
// If both ends of a wall lie strictly outside any hull edge, it cannot
// intersect a ray ending in this region. Keep uncertain/rounded boundaries.
const cross=(a:LightPoint,b:LightPoint,c:LightPoint)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
function rayCorridor(p:LightPoint,q:ReturnType<typeof regionRect>){
 const points=[p,{x:q.x-1,y:q.y-1},{x:q.r+1,y:q.y-1},{x:q.r+1,y:q.d+1},{x:q.x-1,y:q.d+1}].sort((a,b)=>a.x-b.x||a.y-b.y);
 const half=(ps:LightPoint[])=>{const h:LightPoint[]=[];for(const v of ps){while(h.length>1&&cross(h[h.length-2],h[h.length-1],v)<=0)h.pop();h.push(v);}return h;};
 const a=half(points),b=half([...points].reverse());return [...a.slice(0,-1),...b.slice(0,-1)];
}
function wallMayCrossCorridor(w:LightWall,h:LightPoint[]){
 if(h.length<3||![w.a.x,w.a.y,w.b.x,w.b.y].every(Number.isFinite))return true;
 return h.every((a,i)=>{const b=h[(i+1)%h.length],margin=Math.hypot(b.x-a.x,b.y-a.y);return cross(a,b,w.a)>=-margin||cross(a,b,w.b)>=-margin;});
}
// Wall coordinate uniforms are useful for a moving single source, but
// padded slots inflate the combined GPU program. In dense regions use
// literals, and omit the penumbra kernel only when softness is already zero.
export function denseRegionLight(l:ResolvedLight):ResolvedLight{
 return {...l,wallUniformSlots:undefined,hardWallOnly:l.hardWallOnly||l.segments.length>DENSE_LIGHT_WALLS||l.shadowSoftness===0};
}

function regionSources(b:BoundedSolarPlan,lights:readonly ResolvedLight[]):ResolvedLight[]{
 const q=regionRect(b);
 return lights.flatMap(l=>{
  const radius=lightCullRadius(l),p=l.position;
  if(![radius,p.x,p.y].every(Number.isFinite)||radius<=0)return [l];
  const dx=Math.max(q.x-p.x,0,p.x-q.r),dy=Math.max(q.y-p.y,0,p.y-q.d);
  if(dx*dx+dy*dy>radius*radius)return [];
  const local=denseRegionLight(l);
  if(l.lineHalfLength!==undefined||!local.hardWallOnly)return [local];
  const corridor=rayCorridor(p,q);
  // Literal shader walls are rounded to tenths; expand the CPU bounds
  // to cover rounding and the pixel boundary on either side.
  const x=Math.min(q.x,p.x)-1,y=Math.min(q.y,p.y)-1,r=Math.max(q.r,p.x)+1,d=Math.max(q.d,p.y)+1;
  const segments=l.segments.filter(w=>Math.max(w.a.x,w.b.x)>=x&&Math.min(w.a.x,w.b.x)<=r&&Math.max(w.a.y,w.b.y)>=y&&Math.min(w.a.y,w.b.y)<=d&&wallMayCrossCorridor(w,corridor));
  return [{...local,segments}];
 });
}
const regionWork=(ls:readonly ResolvedLight[])=>ls.reduce((n,l)=>n+12+l.segments.length*(l.hardWallOnly?1:4)+activeLightEffects(l).length*12,0);
export function denseSolarRegions(plan:BoundedSolarPlan,lights:ResolvedLight[]):DenseSolarRegion[]{
 const regions:DenseSolarRegion[]=[{bounded:plan,sources:regionSources(plan,lights)}];
 while(regions.length<16){
  let best:{index:number;parts:DenseSolarRegion[];gain:number}|undefined;
  for(const [index,region] of regions.entries()){
   const b=region.bounded,ls=region.sources,work=regionWork(ls);
   if(work<=DENSE_LIGHT_WALLS||!ls.length)continue;
   const q=regionRect(b);
   for(const axis of ["x","y"] as const){
    const start=q[axis],extent=axis==="x"?b.width:b.height;
    const cuts=new Set<number>([Math.round(start+extent/2)]);
    for(const l of ls){const p=l.position[axis],r=lightCullRadius(l);cuts.add(Math.floor(p-r));cuts.add(Math.ceil(p+r));}
    for(const cut of cuts){
     const offset=cut-start;if(offset<32||extent-offset<32)continue;
     const a={...b,...(axis==="x"?{width:offset}:{height:offset})};
     const z={...b,position:{...b.position,[axis]:cut},...(axis==="x"?{width:extent-offset}:{height:extent-offset})};
     // Use the original list, so a wall or source is never lost through
     // accumulated rounding or changes to the parent region.
     const one=regionSources(a,lights),two=regionSources(z,lights);
     const gain=work*b.width*b.height-regionWork(one)*a.width*a.height-regionWork(two)*z.width*z.height;
     if(gain>0&&(!best||gain>best.gain))best={index,parts:[{bounded:a,sources:one},{bounded:z,sources:two}],gain};
    }
   }
  }
  if(!best)break;
  regions.splice(best.index,1,...best.parts);
 }
 return regions;
}

export function nativeSolarPasses(plan:BoundedSolarPlan,lights:ResolvedLight[],grade:SolarGrade|null,mode:SolarCompositor,z:number,shaderFor=compatibleLightShader,ambientShaderFor=nativeAmbientShader,compositeShaderFor=nativeDenseCompositeShader,partitionDense=true){
 const ambient=mode==="ambient"||mode==="advanced",particles=mode==="particles"||mode==="advanced";
 const ambientSources=withoutLightFx(lights),sources=particles?lights:ambientSources;
 const color=nativeAmbientColor(grade),mapPlan=ambient&&plan.map&&color.alpha>0?planBoundedSolar(plan.map,[]):null;
 const dense=sources.length>1&&(sources.reduce((n,l)=>n+l.segments.length,0)>DENSE_LIGHT_WALLS||partitionDense&&sources.reduce((n,l)=>n+wallSlots(l),0)>=32);
 const common={blend:"SRC_OVER" as const,layer:"MAP" as const};
 if(dense&&partitionDense){
  const extent=mapPlan?plan:planBoundedSolar(null,sources);
  if(!extent)return [];
  return denseSolarRegions(extent,sources).flatMap(({bounded,sources:region})=>{const local=region.map(compactNativeHardWalls);return mapPlan?[{...common,shader:compositeShaderFor(local,particles),uniforms:[{name:"skyRgb",value:color.rgb},{name:"skyAlpha",value:color.alpha},...boundedSolarUniforms(bounded),{name:"solarOrigin",value:bounded.position},...lightUniformValues(local)],z,bounded}]:local.length?[{...common,shader:shaderFor(local,particles),uniforms:[{name:"solarOrigin",value:bounded.position},...lightUniformValues(local)],z,bounded}]:[];});
 }
 if(dense&&mapPlan){
  return [{...common,shader:compositeShaderFor(sources,particles),uniforms:[{name:"skyRgb",value:color.rgb},{name:"skyAlpha",value:color.alpha},...boundedSolarUniforms(plan),{name:"solarOrigin",value:plan.position},...lightUniformValues(sources)],z,bounded:plan}];
 }
 const emissionPlan=planBoundedSolar(null,sources);
 // Keep the verified light pass unchanged. The separate ambient pass uses
 // the same source geometry but omits FX to cut soft openings in its tint.
 return [
  ...(mapPlan?[{...common,shader:ambientShaderFor(ambientSources),uniforms:[{name:"skyRgb",value:color.rgb},{name:"skyAlpha",value:color.alpha},...(ambientSources.length?[{name:"solarOrigin",value:mapPlan.position},...lightUniformValues(ambientSources)]:[])],z,bounded:mapPlan}]:[]),
  ...(emissionPlan?[{...common,shader:shaderFor(sources,particles),uniforms:[{name:"solarOrigin",value:emissionPlan.position},...lightUniformValues(sources)],z:z+(mapPlan?1:0),bounded:emissionPlan}]:[])
 ];
}
