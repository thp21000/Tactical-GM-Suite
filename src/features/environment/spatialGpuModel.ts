import {SPATIAL_PREVIEW_KINDS,spatialPreviewParameters,type SpatialPreviewKind} from "./spatialFilterPreviewModel.ts";
import {spatialTapBudget,type SpatialQuality} from "./spatialSamplingModel.ts";
export function spatialGpuParameters(kind:SpatialPreviewKind,intensity:number,quality:SpatialQuality){
 const p=spatialPreviewParameters(kind,intensity);
 return {mode:SPATIAL_PREVIEW_KINDS.indexOf(kind),strength:p.strength,radius:p.displacement/2,blur:p.blur,chromatic:p.chromatic,budget:spatialTapBudget(kind,quality)};
}
export function compareSpatialPixels(a:Uint8ClampedArray,b:Uint8ClampedArray){
 if(a.length!==b.length||a.length%4!==0)return null;
 let different=0,maxDelta=0;
 for(let i=0;i<a.length;i+=4){
  let delta=0;for(let c=0;c<4;c++)delta=Math.max(delta,Math.abs(a[i+c]-b[i+c]));
  if(delta>0)different++;maxDelta=Math.max(maxDelta,delta);
 }
 return {different,maxDelta,pixels:a.length/4};
}
export const SPATIAL_GPU_VERTEX=`#version 300 es
void main(){
 vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 gl_Position=vec4(p*2.0-1.0,0.0,1.0);
}`;
// Only synthetic lab textures. Integer texelFetch avoids interpolation across
// a visibility boundary. Test the mask before fetching any source color.
export const SPATIAL_GPU_FRAGMENT=`#version 300 es
precision highp float;
precision highp int;
uniform sampler2D sourceTex;
uniform sampler2D maskTex;
uniform int mode;
uniform int budget;
uniform float strength;
uniform float radius;
uniform float blurRadius;
uniform float chromatic;
out vec4 color;
bool allowed(ivec2 p){
 ivec2 size=textureSize(maskTex,0);
 if(any(lessThan(p,ivec2(0)))||any(greaterThanEqual(p,size)))return false;
 return texelFetch(maskTex,p,0).r>0.5;
}
vec4 tap(ivec2 center,vec2 offset,vec4 fallback){
 ivec2 p=ivec2(floor(vec2(center)+offset+0.5));
 if(!allowed(p))return fallback;
 return texelFetch(sourceTex,p,0);
}
const ivec2 offsets[9]=ivec2[9](ivec2(0,0),ivec2(-1,0),ivec2(1,0),ivec2(0,-1),ivec2(0,1),ivec2(-1,-1),ivec2(1,-1),ivec2(-1,1),ivec2(1,1));
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 if(!allowed(p)){color=vec4(24.0,28.0,37.0,255.0)/255.0;return;}
 vec4 center=texelFetch(sourceTex,p,0);
 if(strength<=0.0){color=center;return;}
 float x=float(p.x),y=float(p.y);
 if(mode==2){
  vec4 sum=vec4(0.0);
  for(int i=0;i<9;i++){if(i>=budget)break;sum+=tap(p,vec2(offsets[i])*blurRadius,center);}
  color=sum/float(budget);
 }else if(mode==4){
  color=vec4(tap(p,vec2(chromatic,0.0),center).r,center.g,tap(p,vec2(-chromatic,0.0),center).b,center.a);
 }else{
  float dx=0.0,dy=0.0;
  if(mode==0){dx=sin(y*0.19)*radius;dy=cos(x*0.12)*radius*0.25;}
  else if(mode==1){dx=sin(y*0.23+x*0.08)*radius;dy=cos(x*0.18-y*0.06)*radius;}
  else if(mode==3){dx=sin(y*0.13+x*0.16)*radius;dy=cos(x*0.15-y*0.13)*radius;}
  else{dx=sin(floor(y/5.0)*2.1)*radius;}
  color=tap(p,vec2(dx,dy),center);
 }
}`;
