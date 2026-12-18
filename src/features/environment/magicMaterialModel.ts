import type {FluidFeature} from "./fluidFeatureModel.ts";
type Point={x:number;y:number};
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const mod=(n:number,d=16)=>((n%d)+d)%d;
const k=2*Math.PI/16;
// Two spiral arms, computed from the normalized second angular harmonic.
// A smooth core and radial envelope remove the center singularity and keep
// the effect strictly within its authored radius.
export function magicVortexSample(delta:Point,phaseTime:number,strength=1){
 if(![delta.x,delta.y,phaseTime,strength].every(Number.isFinite))return 0;
 const r=Math.hypot(delta.x,delta.y);
 if(r>=1||r<1e-8)return 0;
 const x=delta.x/r,y=delta.y/r,phase=k*(12*r-4*mod(phaseTime));
 const spiral=.5+.5*((x*x-y*y)*Math.cos(phase)-2*x*y*Math.sin(phase));
 return clamp(strength)*smooth(0,.15,r)*(1-smooth(.6,1,r))*smooth(.55,.96,spiral);
}
export function magicSourceSample(features:readonly FluidFeature[],point:Point,phaseTime:number){
 if(![point.x,point.y,phaseTime].every(Number.isFinite))return 0;
 let vortex=0;
 for(const f of features)if(f.kind==="source"&&f.r>0){
  vortex=Math.max(vortex,magicVortexSample({x:(point.x-f.x)/f.r,y:(point.y-f.y)/f.r},phaseTime*(f.rate??100)/100,f.strength/100));
 }
 return vortex;
}
export function magicMaterialSample(p:Point,phaseTime:number,waves:number,glowAmount:number,energy:number,source:number){
 if(![p.x,p.y,phaseTime,waves,glowAmount,energy,source].every(Number.isFinite))return null;
 const t=mod(phaseTime),x=mod(p.x-t),y=mod(p.y),w=clamp(waves),g=clamp(glowAmount),e=clamp(energy);
 const warp=.75*w*Math.sin(k*(3*x-5*y+2*t));
 const strand=.5+.5*Math.sin(k*(3*x+9*y)+warp);
 const braid=.5+.5*Math.sin(k*(7*x-4*y-3*t)+warp);
 const filament=smooth(.68,.97,.65*strand+.35*braid);
 const pulse=.5+.5*Math.sin(k*(2*x+y-4*t));
 const ambient=magicVortexSample({x:(mod(x,4)-2)/1.8,y:(mod(y,4)-2)/1.8},t,.55);
 const vortex=Math.max(ambient*w,clamp(source));
 const shade=clamp(.19+.25*braid+.26*w*strand+.23*vortex);
 const glow=clamp(g*Math.max(filament*(.35+.65*w)*(.65+.35*pulse),vortex*(.55+.45*e)));
 return {shade,glow,emission:glow*(.35+.25*pulse),noise:braid,vortex};
}
const lit=(v:number)=>v.toFixed(5);
// Source-specific functions contain only validated geometry and constants.
// Raw phase is scaled by each source rate before wrapping, avoiding jumps
// when a noninteger rate crosses the common animation period.
export function magicSourcesShader(features:readonly FluidFeature[],index:number){
 const sources=features.filter(f=>f.kind==="source"&&f.strength>0);
 if(!sources.length)return "";
 const calls=sources.map(f=>`vortex=max(vortex,magicVortex((coord-vec2(${lit(f.x)},${lit(f.y)}))/${lit(f.r)},phaseTime*${lit((f.rate??100)/100)},${lit(f.strength/100)}));`).join("\n");
 return `float magicSources${index}(vec2 coord,float phaseTime){float vortex=0.0; ${calls} return vortex;}`;
}
export function magicMaterialShader(){
 return `float magicVortex(vec2 delta,float phaseTime,float strength){
  float r=length(delta);
  if(r>=1.0||r<0.00000001)return 0.0;
  vec2 u=delta/r;
  float phase=0.3926990817*(12.0*r-4.0*mod(phaseTime,16.0));
  float spiral=0.5+0.5*((u.x*u.x-u.y*u.y)*cos(phase)-2.0*u.x*u.y*sin(phase));
  return clamp(strength,0.0,1.0)*smoothstep(0.0,0.15,r)*(1.0-smoothstep(0.6,1.0,r))*smoothstep(0.55,0.96,spiral);
 }
 vec4 magicMaterial(vec2 p,float phaseTime,float waves,float glowAmount,float energy,float source){
  float t=mod(phaseTime,16.0); p=mod(p-vec2(t,0.0),16.0);
  const float k=0.3926990817;
  float w=clamp(waves,0.0,1.0),g=clamp(glowAmount,0.0,1.0),e=clamp(energy,0.0,1.0);
  float warp=0.75*w*sin(k*(3.0*p.x-5.0*p.y+2.0*t));
  float strand=0.5+0.5*sin(k*(3.0*p.x+9.0*p.y)+warp);
  float braid=0.5+0.5*sin(k*(7.0*p.x-4.0*p.y-3.0*t)+warp);
  float filament=smoothstep(0.68,0.97,0.65*strand+0.35*braid);
  float pulse=0.5+0.5*sin(k*(2.0*p.x+p.y-4.0*t));
  float ambient=magicVortex((mod(p,4.0)-vec2(2.0))/1.8,t,0.55);
  float vortex=max(ambient*w,clamp(source,0.0,1.0));
  float shade=clamp(0.19+0.25*braid+0.26*w*strand+0.23*vortex,0.0,1.0);
  float glow=clamp(g*max(filament*(0.35+0.65*w)*(0.65+0.35*pulse),vortex*(0.55+0.45*e)),0.0,1.0);
  return vec4(shade,glow,glow*(0.35+0.25*pulse),braid);
 }`;
}
