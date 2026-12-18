type Point={x:number;y:number};
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const mod=(n:number,d:number)=>((n%d)+d)%d;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const k=2*Math.PI/16;
// Periodic value noise matches hashFx on a wrapped 32-cell lattice.
function smokeNoise(p:Point){
 const x=p.x*2,y=p.y*2,ix=Math.floor(x),iy=Math.floor(y),u=x-ix,v=y-iy;
 const hash=(a:number,b:number)=>mod(Math.sin(mod(a,32)*12.9898+mod(b,32)*78.233)*43758.5453,1);
 return mix(mix(hash(ix,iy),hash(ix+1,iy),u*u*(3-2*u)),mix(hash(ix,iy+1),hash(ix+1,iy+1),u*u*(3-2*u)),v*v*(3-2*v));
}
// Coordinates are aligned to the authored (or weather-derived) wind.
// Speed stretches the clouds and reduces density, never the painted mask.
export function smokeMaterialSample(p:Point,phaseTime:number,energy:number,high:boolean){
 if(![p.x,p.y,phaseTime,energy].every(Number.isFinite))return null;
 const t=mod(phaseTime,16),e=clamp(energy);
 const x=mod(p.x-t,16),y=mod(p.y,16);
 const curl=.85*Math.sin(k*(2*y+t))+.35*Math.sin(k*(x-3*y-2*t));
 const q={x:x+curl*(.5+.5*e),y:y+.7*Math.sin(k*(3*x-y+t))};
 const coarse=smokeNoise(q),detail=smokeNoise({x:q.x*2+3,y:q.y*2-2});
 const body=high?.64*coarse+.26*detail+.1*smokeNoise({x:q.x*4-1,y:q.y*4+5}):.72*coarse+.28*detail;
 const plume=.5+.5*Math.sin(k*(x+3*y)+curl);
 const density=smooth(.19,.81,body*.8+plume*.2)*(1-.4*e);
 const shade=clamp(.24+.54*body+.15*plume);
 return {density,shade};
}
// No scene texture, fog/light sampling, new uniforms or GPU storage.
// Integer spatial/temporal frequencies permit a continuous wrap.
export function smokeMaterialShader(high:boolean){
 return `float smokeNoise(vec2 p){
  vec2 cell=p*2.0,i=floor(cell),v=fract(cell);v=v*v*(3.0-2.0*v);
  return mix(mix(hashFx(mod(i,32.0)),hashFx(mod(i+vec2(1.0,0.0),32.0)),v.x),mix(hashFx(mod(i+vec2(0.0,1.0),32.0)),hashFx(mod(i+vec2(1.0,1.0),32.0)),v.x),v.y);
 }
 vec2 smokeMaterial(vec2 p,float phaseTime,float energy){
  float t=mod(phaseTime,16.0),e=clamp(energy,0.0,1.0);
  p=mod(p-vec2(t,0.0),16.0);
  const float k=0.3926990817;
  float curl=0.85*sin(k*(2.0*p.y+t))+0.35*sin(k*(p.x-3.0*p.y-2.0*t));
  vec2 q=p+vec2(curl*(0.5+0.5*e),0.7*sin(k*(3.0*p.x-p.y+t)));
  float coarse=smokeNoise(q),detail=smokeNoise(q*2.0+vec2(3.0,-2.0));
  float body=${high?"0.64*coarse+0.26*detail+0.1*smokeNoise(q*4.0+vec2(-1.0,5.0))":"0.72*coarse+0.28*detail"};
  float plume=0.5+0.5*sin(k*(p.x+3.0*p.y)+curl);
  float density=smoothstep(0.19,0.81,body*0.8+plume*0.2)*(1.0-0.4*e);
  return vec2(density,clamp(0.24+0.54*body+0.15*plume,0.0,1.0));
 }`;
}
