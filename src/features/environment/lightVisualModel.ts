// A bounded artistic falloff; the mechanical bright/outer radii are not changed.
// CPU equivalent for preview/tests; the shader below uses the same coefficients.
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/Math.max(b-a,.00001));return t*t*(3-2*t);};
export function lightFalloff(distance:number,bright:number,outer:number,diffusion=50){
 if(![distance,bright,outer].every(Number.isFinite)||outer<=0||bright<0||bright>outer||distance<0||distance>=outer)return 0;
 const spread=clamp(diffusion/100),r=distance/outer;
 // Finite inverse-square-inspired core and a separately eased outer tail.
 // No singularity at the emitter and no change to the mechanical radii.
 const core=(bright>0?1:.60)/(1+(4-2.8*spread)*r*r);
 const tail=1-smooth(bright,outer,distance);
 return core*Math.pow(tail,1.60-1.05*spread)*(1-smooth(outer*.90,outer,distance));
}
export function coneFalloff(cosine:number,cutoff:number){
 if(cutoff<=-1.5)return 1;
 // Feather only the outer quarter of the cosine interval for narrow beams.
 // A fixed .12 ramp swallowed almost the entire searchlight cone.
 return smooth(cutoff,cutoff+Math.min(.12,(1-cutoff)*.25),cosine);
}
export const LIGHT_FALLOFF_SHADER=`
float lightFalloff(float d,float bright,float outer,float diffusion){
 if(d>=outer) return 0.0;
 float spread=clamp(diffusion,0.0,1.0),r=d/max(outer,0.00001);
 float core=(bright>0.0?1.0:0.60)/(1.0+(4.0-2.8*spread)*r*r);
 float tail=1.0-smoothstep(bright,max(outer,bright+0.00001),d);
 return core*pow(max(0.0,tail),1.60-1.05*spread)*(1.0-smoothstep(outer*0.90,outer,d));
}
float coneFalloff(float cosine,float cutoff){
 if(cutoff<=-1.5)return 1.0;
 return smoothstep(cutoff,cutoff+min(0.12,(1.0-cutoff)*0.25),cosine);
}
`;

export function lightPhase(id:string){
 let hash=2166136261;
 for(let i=0;i<id.length;i++)hash=Math.imul(hash^id.charCodeAt(i),16777619);
 return (hash>>>0)/4294967296*997;
}
export function softShadowFactor(centerBlocked:boolean,leftBlocked:boolean,rightBlocked:boolean,softness:number){
 if(centerBlocked)return 0;
 return 1-0.60*clamp(softness/100)*((Number(leftBlocked)+Number(rightBlocked))/2);
}
// Conservative penumbra on the lit side of a wall. The caller must
// reject the hard central wall ray before applying this attenuation.
type ShadowPoint={x:number;y:number};
type ShadowWall={a:ShadowPoint;b:ShadowPoint;oneSided?:boolean};
const sub=(a:ShadowPoint,b:ShadowPoint)=>({x:a.x-b.x,y:a.y-b.y});
const cross=(a:ShadowPoint,b:ShadowPoint)=>a.x*b.y-a.y*b.x;
export function wallEdgePenumbra(source:ShadowPoint,target:ShadowPoint,wall:ShadowWall,outer:number,softness:number){
 if(![source.x,source.y,target.x,target.y,wall.a.x,wall.a.y,wall.b.x,wall.b.y,outer,softness].every(Number.isFinite)||outer<=0||softness<=0)return 1;
 const soft=clamp(softness/100),s=sub(wall.b,wall.a);
 if(Math.hypot(s.x,s.y)<.00001||wall.oneSided&&cross(s,sub(source,wall.a))<=0)return 1;
 const p=sub(target,source);
 const edge=(endpoint:ShadowPoint)=>{
  const e=sub(endpoint,source),len=Math.hypot(e.x,e.y);
  if(len<.00001)return 1;
  const along=(p.x*e.x+p.y*e.y)/len;
  if(along<=len)return 1;
  const width=Math.min(outer*.10,outer*.035*soft*(along-len)/Math.max(len,outer*.01));
  if(width<.00001)return 1;
  const distance=Math.abs(cross(e,p))/len;
  return 1-.68*soft*(1-smooth(0,width,distance));
 };
 return Math.min(edge(wall.a),edge(wall.b));
}
export const WALL_PENUMBRA_SHADER=`
float endpointPenumbra(vec2 source,vec2 target,vec2 endpoint,float outer,float soft){
 vec2 e=endpoint-source,p=target-source;
 float len=length(e);
 if(len<0.00001)return 1.0;
 float along=dot(p,e)/len;
 if(along<=len)return 1.0;
 float width=min(outer*0.10,outer*0.035*soft*(along-len)/max(len,outer*0.01));
 if(width<0.00001)return 1.0;
 float distanceToEdge=abs(cross2(e,p))/len;
 return 1.0-0.68*soft*(1.0-smoothstep(0.0,width,distanceToEdge));
}
float wallPenumbra(vec2 source,vec2 target,vec2 a,vec2 b,float one,float outer,float soft){
 if(length(b-a)<0.00001||one>0.5&&cross2(b-a,source-a)<=0.0)return 1.0;
 return min(endpointPenumbra(source,target,a,outer,soft),endpointPenumbra(source,target,b,outer,soft));
}
`;
export const FLAME_FIELD_SHADER=`
float flameHash(float n){return fract(sin(n*127.1+311.7)*43758.5453);}
float flameNoise(float x){
 float i=floor(x),u=fract(x);u=u*u*(3.0-2.0*u);
 return mix(flameHash(i),flameHash(i+1.0),u);
}
float flameMotion(float clock,float phase){
 return 0.55*flameNoise(clock*2.0+phase)+0.30*flameNoise(clock*3.1+phase*1.71)+0.15*flameNoise(clock*4.1+phase*2.37);
}
// x: intensity, y: radius. All modes stay within the configured maximum.
vec2 animationField(float mode,float clock,float phase,float amount){
 if(mode<0.5||amount<=0.0)return vec2(1.0);
 float t=clock+phase; float wave=0.5+0.5*sin(t*1.5); float noise=(mode<1.5||(mode>=4.5&&mode<5.5)||(mode>=6.5&&mode<7.5))?flameMotion(clock,phase):0.0;
 vec2 v=vec2(1.0);
 if(mode<1.5)v=vec2(0.35+0.65*noise,0.72+0.28*noise);
 else if(mode<2.5)v=vec2(0.20+0.80*wave,0.80+0.20*wave);
 else if(mode<3.5){float b=0.5+0.5*sin(t*0.95);v=vec2(0.42+0.58*b,0.50+0.50*b);}
 else if(mode<4.5){float b=0.75*flameNoise(clock*1.7+phase)+0.25*flameNoise(clock*5.3+phase*1.9);v=vec2(0.42+0.58*b,0.76+0.24*b);}
 else if(mode<5.5){float gust=flameNoise(clock*0.55+phase*0.73);float b=clamp(noise*1.04+gust*0.26,0.0,1.0);v=vec2(0.28+0.72*b,0.66+0.34*b);}
 else if(mode<6.5){float b=flameNoise(clock*0.7+phase);v=vec2(0.18+0.82*b,0.70+0.30*b);}
 else if(mode<7.5){float b=flameNoise(clock*1.3+phase)*noise;v=vec2(0.12+0.88*b,0.55+0.45*b);}
 else if(mode<8.5){float b=0.5+0.5*sin(t*1.15+sin(t*0.42));v=vec2(0.30+0.70*b,0.68+0.32*b);}
 else if(mode<9.5){float b=fract(t*0.34);float h=max(1.0-smoothstep(0.0,0.16,abs(b-0.18)),0.75*(1.0-smoothstep(0.0,0.13,abs(b-0.42))));v=vec2(0.25+0.75*h,0.78+0.22*h);}
 else if(mode<10.5){float b=pow(0.5+0.5*sin(t*0.8),4.0);v=vec2(0.18+0.82*b,0.60+0.40*b);}
 else if(mode<11.5){float b=smoothstep(0.18,0.82,flameNoise(clock*1.1+phase));v=vec2(0.25+0.75*b,1.0);}
 else if(mode<12.5){float b=smoothstep(0.25,0.75,0.5+0.5*sin(t*2.0));v=vec2(0.18+0.82*b,0.85+0.15*b);}
 else if(mode<13.5){float b=0.5+0.5*sin(t*1.0);v=vec2(0.32+0.68*b,0.62+0.38*b);}
 else if(mode<14.5){float b=0.5+0.5*sin(t*0.55+sin(t*0.27));v=vec2(0.20+0.80*b,0.74+0.26*b);}
 else {float b=pow(0.5+0.5*sin(t*0.70),3.0);v=vec2(0.16+0.84*b,0.80+0.20*b);}
 return mix(vec2(1.0),clamp(v,vec2(0.0),vec2(1.0)),clamp(amount,0.0,1.0));
}
`;
