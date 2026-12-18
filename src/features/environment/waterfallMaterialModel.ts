import {flowSegments,type FlowPath} from "./fluidFlowModel.ts";
type Point={x:number;y:number};
export type FallOutlet={point:Point;dir:Point;width:number};
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const mod=(n:number)=>((n%16)+16)%16;
const k=2*Math.PI/16;
// The main outlet and outgoing/independent branches terminate a curtain.
// A linked incoming arm ends in a junction, not a second waterfall impact.
export function waterfallOutlets(main:FlowPath|undefined,branches:readonly FlowPath[]=[]):FallOutlet[]{
 if(!main)return [];
 return [main,...branches.filter(p=>p.junction?.end!=="end")].flatMap(path=>{
  const segments=flowSegments(path),s=segments[segments.length-1];
  if(!s||s.length<=0)return [];
  return [{point:s.b,dir:{x:(s.b.x-s.a.x)/s.length,y:(s.b.y-s.a.y)/s.length},width:(path.widths?.[path.widths.length-1]??100)/100}];
 });
}
// Bounded projected impact, a visual envelope in grid units. It is
// independent of texture advection and never creates new liquid coverage.
export function waterfallImpact(delta:Point,dir:Point,width:number,phaseTime:number):{envelope:number;rings:number}|null{
 if(![delta.x,delta.y,dir.x,dir.y,width,phaseTime].every(Number.isFinite)||width<=0)return null;
 const a=delta.x*dir.x+delta.y*dir.y,b=(-delta.x*dir.y+delta.y*dir.x)/width;
 const envelope=smooth(-.75,-.12,a)*(1-smooth(.25,2.6,a))*(1-smooth(.35,1.5,Math.abs(b)));
 const r=Math.hypot(a,b),ring=.5+.5*Math.sin(k*(8*r-5*mod(phaseTime)));
 return {envelope,rings:envelope*ring*ring};
}
export function waterfallMaterialSample(p:Point,phaseTime:number,waves:number,foamAmount:number,energy:number,impact:{envelope:number;rings:number}){
 if(![p.x,p.y,phaseTime,waves,foamAmount,energy,impact.envelope,impact.rings].every(Number.isFinite))return null;
 const t=mod(phaseTime),x=mod(p.x-2*t),y=mod(p.y),w=clamp(waves),f=clamp(foamAmount),e=clamp(energy);
 const curtain=.5+.5*Math.sin(k*(2*x+23*y)+.55*Math.sin(k*(3*x+4*y)));
 const sheets=.5+.5*Math.sin(k*(7*x+3*y)+.8*Math.sin(k*(2*x-5*y)));
 const droplets=smooth(.68,.96,.5+.25*Math.sin(k*(11*x+17*y))+.25*Math.sin(k*(13*x-7*y)));
 const hit=clamp(impact.envelope),rings=clamp(impact.rings);
 const shade=clamp(.27+.42*curtain+.19*sheets*w+.12*hit);
 const foam=clamp(f*Math.max(smooth(.64,.95,curtain)*(.25+.55*e)*w,hit*(.3+.35*e)+rings*.22+droplets*hit*.13));
 return {shade,foam,reflection:clamp(w*(sheets*.12+rings*.22)),noise:curtain};
}
const lit=(v:number)=>v.toFixed(5);
export function waterfallImpactShader(main:FlowPath|undefined,branches:readonly FlowPath[]|undefined,index:number){
 const outlets=waterfallOutlets(main,branches);
 if(!outlets.length)return "";
 const calls=outlets.map(o=>`impact=max(impact,fallImpact((coord-vec2(${lit(o.point.x)},${lit(o.point.y)}))/max(unit,1.0),vec2(${lit(o.dir.x)},${lit(o.dir.y)}),${lit(o.width)},phaseTime));`).join("\n");
 return `vec2 fallOutlets${index}(vec2 coord,float phaseTime){vec2 impact=vec2(0.0); ${calls} return impact;}`;
}
export function waterfallMaterialShader(hasOutlets:boolean){
 return `${hasOutlets?`vec2 fallImpact(vec2 delta,vec2 dir,float width,float phaseTime){
  float a=dot(delta,dir),b=dot(delta,vec2(-dir.y,dir.x))/width;
  float envelope=smoothstep(-0.75,-0.12,a)*(1.0-smoothstep(0.25,2.6,a))*(1.0-smoothstep(0.35,1.5,abs(b)));
  float r=length(vec2(a,b)),ring=0.5+0.5*sin(0.3926990817*(8.0*r-5.0*mod(phaseTime,16.0)));
  return vec2(envelope,envelope*ring*ring);
 }`:""}
 vec4 waterfallMaterial(vec2 p,float phaseTime,float waves,float foamAmount,float energy,vec2 impact){
  float t=mod(phaseTime,16.0);p=mod(p-vec2(2.0*t,0.0),16.0);
  const float k=0.3926990817;
  float w=clamp(waves,0.0,1.0),f=clamp(foamAmount,0.0,1.0),e=clamp(energy,0.0,1.0);
  float curtain=0.5+0.5*sin(k*(2.0*p.x+23.0*p.y)+0.55*sin(k*(3.0*p.x+4.0*p.y)));
  float sheets=0.5+0.5*sin(k*(7.0*p.x+3.0*p.y)+0.8*sin(k*(2.0*p.x-5.0*p.y)));
  float droplets=smoothstep(0.68,0.96,0.5+0.25*sin(k*(11.0*p.x+17.0*p.y))+0.25*sin(k*(13.0*p.x-7.0*p.y)));
  float hit=clamp(impact.x,0.0,1.0),rings=clamp(impact.y,0.0,1.0);
  float shade=clamp(0.27+0.42*curtain+0.19*sheets*w+0.12*hit,0.0,1.0);
  float foam=clamp(f*max(smoothstep(0.64,0.95,curtain)*(0.25+0.55*e)*w,hit*(0.3+0.35*e)+rings*0.22+droplets*hit*0.13),0.0,1.0);
  return vec4(shade,foam,clamp(w*(sheets*0.12+rings*0.22),0.0,1.0),curtain);
 }`;
}
