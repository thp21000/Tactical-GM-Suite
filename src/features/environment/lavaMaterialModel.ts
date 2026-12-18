type Point={x:number;y:number};
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const mod=(n:number)=>((n%16)+16)%16;
const k=2*Math.PI/16;
// Periodic warped crossing seams delimit slowly drifting crust plates.
// This is an appearance model, not temperature, viscosity or a heat solver.
export function lavaMaterialSample(p:Point,phaseTime:number,waves:number,glowAmount:number,energy:number,edge:number,shoreCooling:number){
 if(![p.x,p.y,phaseTime,waves,glowAmount,energy,edge,shoreCooling].every(Number.isFinite))return null;
 const t=mod(phaseTime),x=mod(p.x-t),y=mod(p.y),w=clamp(waves),g=clamp(glowAmount),e=clamp(energy);
 const cooling=clamp(edge)*clamp(shoreCooling);
 const seamA=Math.abs(Math.sin(k*(3*x+4*y)+.65*Math.sin(k*(x-3*y))));
 const seamB=Math.abs(Math.sin(k*(5*x-2*y)+.7*Math.sin(k*(2*x+y))));
 const seam=Math.min(seamA,seamB);
 const crack=(1-smooth(.025,.12+.16*w+.08*e,seam))*(1-.7*cooling);
 const plate=.5+.5*Math.sin(k*(7*x+5*y)+.65*Math.sin(k*(3*x-y)));
 const pulse=.5+.5*Math.sin(k*(x+2*y-3*t));
 const shade=clamp(.05+.14*plate*(1-.65*cooling)+crack*(.5+.25*w)*(.7+.3*pulse));
 const glow=clamp(crack*g*(.65+.35*pulse));
 return {shade,glow,emission:glow*(.35+.25*pulse),noise:plate,crack,cooling};
}
export function lavaMaterialShader(){
 return `vec4 lavaMaterial(vec2 p,float phaseTime,float waves,float glowAmount,float energy,float edge,float shoreCooling){
  float t=mod(phaseTime,16.0); p=mod(p-vec2(t,0.0),16.0);
  const float k=0.3926990817;
  float w=clamp(waves,0.0,1.0),g=clamp(glowAmount,0.0,1.0),e=clamp(energy,0.0,1.0);
  float cooling=clamp(edge,0.0,1.0)*clamp(shoreCooling,0.0,1.0);
  float seamA=abs(sin(k*(3.0*p.x+4.0*p.y)+0.65*sin(k*(p.x-3.0*p.y))));
  float seamB=abs(sin(k*(5.0*p.x-2.0*p.y)+0.7*sin(k*(2.0*p.x+p.y))));
  float seam=min(seamA,seamB);
  float crack=(1.0-smoothstep(0.025,0.12+0.16*w+0.08*e,seam))*(1.0-0.7*cooling);
  float plate=0.5+0.5*sin(k*(7.0*p.x+5.0*p.y)+0.65*sin(k*(3.0*p.x-p.y)));
  float pulse=0.5+0.5*sin(k*(p.x+2.0*p.y-3.0*t));
  float shade=clamp(0.05+0.14*plate*(1.0-0.65*cooling)+crack*(0.5+0.25*w)*(0.7+0.3*pulse),0.0,1.0);
  float glow=clamp(crack*g*(0.65+0.35*pulse),0.0,1.0);
  return vec4(shade,glow,glow*(0.35+0.25*pulse),plate);
 }`;
}
