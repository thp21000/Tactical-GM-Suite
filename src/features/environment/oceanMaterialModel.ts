type Point={x:number;y:number};
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const mod=(n:number)=>((n%16)+16)%16;
const k=2*Math.PI/16;
// Three bounded forward probes of the existing liquid mask. A shore
// facing away from the wave direction does not generate a breaker.
export function oceanCoastExposure(center:number,near:number,mid:number,far:number){
 if(![center,near,mid,far].every(Number.isFinite))return 0;
 return smooth(0,1,.5*clamp(center-near)+.3*clamp(center-mid)+.2*clamp(center-far));
}
export function oceanMaterialSample(p:Point,phaseTime:number,waves:number,foamAmount:number,energy:number,coast:number,shoreFoam:number){
 if(![p.x,p.y,phaseTime,waves,foamAmount,energy,coast,shoreFoam].every(Number.isFinite))return null;
 const x=mod(p.x),y=mod(p.y),t=mod(phaseTime),w=clamp(waves),f=clamp(foamAmount),e=clamp(energy),c=clamp(coast),sf=clamp(shoreFoam);
 // A dominant long swell, a secondary oblique train and a small cross-sea.
 const primary=Math.sin(k*(3*x+y-4*t)+.45*Math.sin(k*(2*y+t)));
 const secondary=Math.sin(k*(5*x-3*y-7*t));
 const chop=Math.sin(k*(11*x+9*y-13*t));
 const swell=.5+.5*(.68*primary+.23*secondary+.09*chop);
 const crest=smooth(.74,.97,swell);
 const breaker=smooth(.48,.92,.5+.5*primary);
 // An opposing wave phase, enveloped by the same land-facing shore.
 // A lingering foam band follows the returning visual phase.
 const backwash=smooth(.48,.9,.5+.5*Math.sin(k*(5*x+2*y+6*t)));
 const shore=c*w*sf*(.17+.58*breaker+.25*backwash);
 const whitecaps=f*w*(.25+.75*e)*crest;
 const shade=clamp(.24+.54*swell*w+.1*(1-w)+.08*c*w*breaker);
 const foam=clamp(Math.max(whitecaps,shore));
 const reflection=clamp(w*(.10*crest+.16*c*breaker));
 return {shade,foam,reflection,noise:swell,breaker,backwash};
}
// No new samplers/uniforms, no scene pixels, no simulated shoreline motion.
export function oceanMaterialShader(){
 return `float oceanCoastExposure(float center,float nearMask,float midMask,float farMask){
  return smoothstep(0.0,1.0,0.5*clamp(center-nearMask,0.0,1.0)+0.3*clamp(center-midMask,0.0,1.0)+0.2*clamp(center-farMask,0.0,1.0));
 }
 vec4 oceanMaterial(vec2 p,float phaseTime,float waves,float foamAmount,float energy,float coast,float shoreFoam){
  p=mod(p,16.0); float t=mod(phaseTime,16.0);
  const float k=0.3926990817;
  float w=clamp(waves,0.0,1.0),f=clamp(foamAmount,0.0,1.0),e=clamp(energy,0.0,1.0),c=clamp(coast,0.0,1.0),sf=clamp(shoreFoam,0.0,1.0);
  float primary=sin(k*(3.0*p.x+p.y-4.0*t)+0.45*sin(k*(2.0*p.y+t)));
  float secondary=sin(k*(5.0*p.x-3.0*p.y-7.0*t));
  float chop=sin(k*(11.0*p.x+9.0*p.y-13.0*t));
  float swell=0.5+0.5*(0.68*primary+0.23*secondary+0.09*chop);
  float crest=smoothstep(0.74,0.97,swell);
  float breaker=smoothstep(0.48,0.92,0.5+0.5*primary);
  float backwash=smoothstep(0.48,0.9,0.5+0.5*sin(k*(5.0*p.x+2.0*p.y+6.0*t)));
  float shore=c*w*sf*(0.17+0.58*breaker+0.25*backwash);
  float whitecaps=f*w*(0.25+0.75*e)*crest;
  float shade=clamp(0.24+0.54*swell*w+0.1*(1.0-w)+0.08*c*w*breaker,0.0,1.0);
  return vec4(shade,clamp(max(whitecaps,shore),0.0,1.0),clamp(w*(0.10*crest+0.16*c*breaker),0.0,1.0),swell);
 }`;
}
