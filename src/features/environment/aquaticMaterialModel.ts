import {WATER_PERIOD,waterSurfaceSample} from "./waterSurfaceModel.ts";
type Point={x:number;y:number};
type Look=NonNullable<ReturnType<typeof waterSurfaceSample>>;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const mod=(x:number)=>((x%WATER_PERIOD)+WATER_PERIOD)%WATER_PERIOD;
const k=2*Math.PI/WATER_PERIOD;
// Both material refinements operate on the existing periodic analytic water
// sample. They change visual morphology, not depth, pressure or actual flow.
export function riverMaterialSample(p:Point,waves:number,foamAmount:number,energy:number,look:Look):Look|null{
 if(![p.x,p.y,waves,foamAmount,energy,...Object.values(look)].every(Number.isFinite))return null;
 const x=mod(p.x),y=mod(p.y),w=clamp(waves),f=clamp(foamAmount),e=clamp(energy);
 const turbulence=smooth(.3,.85,e)*w;
 const ribbons=.5+.5*Math.sin(k*(2*x+19*y)+.85*Math.sin(k*(3*x-5*y)));
 const breaks=.5+.5*Math.sin(k*(9*x+7*y)+1.2*Math.sin(k*(x+3*y)));
 const streak=smooth(.68,.96,ribbons)*smooth(.24,.76,breaks*.6+look.noise*.4);
 return {shade:clamp(look.shade+(ribbons-.5)*turbulence*.18),foam:clamp(Math.max(look.foam,streak*f*turbulence*.85)),reflection:clamp(look.reflection*(1-.35*turbulence)),noise:look.noise};
}
// Counter-propagating fronts on a fixed spatial lattice, not a directional
// river current. Time is wrapped only at an integer wave period.
export function poolMaterialSample(p:Point,phaseTime:number,waves:number,foamAmount:number,energy:number,look:Look):Look|null{
 if(![p.x,p.y,phaseTime,waves,foamAmount,energy,...Object.values(look)].every(Number.isFinite))return null;
 const x=mod(p.x),y=mod(p.y),t=mod(phaseTime),w=clamp(waves),f=clamp(foamAmount),e=clamp(energy);
 const rippleA=Math.sin(k*(5*x+3*y-2*t));
 const rippleB=Math.sin(k*(-3*x+7*y+3*t)+.45*Math.sin(k*(x+y)));
 const ripple=.5+.25*(rippleA+rippleB);
 const interference=smooth(.75,.97,ripple);
 return {shade:clamp(.65*look.shade+.35*(.42+(ripple-.5)*w*.55)),foam:clamp(Math.min(f,look.foam*.22+interference*f*w*e*.18)),reflection:clamp(look.reflection*.75+interference*w*.12),noise:look.noise};
}
// Shader code emitted only for materials used in the active scene; no new
// uniforms, scene samplers, texture allocations or per-pixel mask reads.
export function aquaticMaterialShader(river:boolean,pool:boolean){
 return [
 river?`vec4 riverMaterial(vec2 p,float waves,float foamAmount,float energy,vec4 look){
  p=mod(p,16.0);
  const float k=0.3926990817;
  float turbulence=smoothstep(0.3,0.85,clamp(energy,0.0,1.0))*clamp(waves,0.0,1.0);
  float ribbons=0.5+0.5*sin(k*(2.0*p.x+19.0*p.y)+0.85*sin(k*(3.0*p.x-5.0*p.y)));
  float breaks=0.5+0.5*sin(k*(9.0*p.x+7.0*p.y)+1.2*sin(k*(p.x+3.0*p.y)));
  float streak=smoothstep(0.68,0.96,ribbons)*smoothstep(0.24,0.76,breaks*0.6+look.w*0.4);
  return vec4(clamp(look.x+(ribbons-0.5)*turbulence*0.18,0.0,1.0),clamp(max(look.y,streak*clamp(foamAmount,0.0,1.0)*turbulence*0.85),0.0,1.0),clamp(look.z*(1.0-0.35*turbulence),0.0,1.0),look.w);
 }`:"",
 pool?`vec4 poolMaterial(vec2 p,float phaseTime,float waves,float foamAmount,float energy,vec4 look){
  p=mod(p,16.0); float t=mod(phaseTime,16.0);
  const float k=0.3926990817;
  float w=clamp(waves,0.0,1.0),f=clamp(foamAmount,0.0,1.0),e=clamp(energy,0.0,1.0);
  float rippleA=sin(k*(5.0*p.x+3.0*p.y-2.0*t));
  float rippleB=sin(k*(-3.0*p.x+7.0*p.y+3.0*t)+0.45*sin(k*(p.x+p.y)));
  float ripple=0.5+0.25*(rippleA+rippleB);
  float interference=smoothstep(0.75,0.97,ripple);
  return vec4(clamp(0.65*look.x+0.35*(0.42+(ripple-0.5)*w*0.55),0.0,1.0),clamp(min(f,look.y*0.22+interference*f*w*e*0.18),0.0,1.0),clamp(look.z*0.75+interference*w*0.12,0.0,1.0),look.w);
 }`:""
 ].filter(Boolean).join("\n");
}
