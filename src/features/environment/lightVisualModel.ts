// A bounded artistic falloff; the mechanical bright/outer radii are not changed.
// CPU equivalent for preview/tests; the shader below uses the same coefficients.
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/Math.max(b-a,.00001));return t*t*(3-2*t);};
export function lightFalloff(distance:number,bright:number,outer:number,diffusion=50){
 if(![distance,bright,outer].every(Number.isFinite)||outer<=0||bright<0||bright>outer||distance<0||distance>=outer)return 0;
 const core=bright>0?1-.40*smooth(0,bright,distance):.60;
 const tail=1-smooth(bright,outer,distance);
 return Math.pow(core*tail,1.55-1.10*clamp(diffusion/100))*(1-smooth(Math.max(0,outer*.92),outer,distance));
}
export function coneFalloff(cosine:number,cutoff:number){
 if(cutoff<=-1.5)return 1;
 return smooth(cutoff,Math.min(1,cutoff+.12),cosine);
}
export const LIGHT_FALLOFF_SHADER=`
float lightFalloff(float d,float bright,float outer,float diffusion){
 if(d>=outer) return 0.0;
 float core=bright>0.0?1.0-0.40*smoothstep(0.0,max(bright,0.00001),d):0.60;
 float tail=1.0-smoothstep(bright,max(outer,bright+0.00001),d);
 return pow(max(0.0,core*tail),1.55-1.10*clamp(diffusion,0.0,1.0))*(1.0-smoothstep(max(0.0,outer*0.92),outer,d));
}
float coneFalloff(float cosine,float cutoff){
 if(cutoff<=-1.5)return 1.0;
 return smoothstep(cutoff,min(1.0,cutoff+0.12),cosine);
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
export const FLAME_FIELD_SHADER=`
float flameHash(float n){return fract(sin(n*127.1+311.7)*43758.5453);}
float flameNoise(float x){
 float i=floor(x),u=fract(x);u=u*u*(3.0-2.0*u);
 return mix(flameHash(i),flameHash(i+1.0),u);
}
float flameMotion(float clock,float phase){
 return 0.55*flameNoise(clock*2.7+phase)+0.30*flameNoise(clock*6.3+phase*1.71)+0.15*flameNoise(clock*13.1+phase*2.37);
}
`;
