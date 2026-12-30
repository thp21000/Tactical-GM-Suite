export const BEAM_MODES=["rotate","sweep","wander"] as const;
export type BeamMode=typeof BEAM_MODES[number];
export type MovingProjection="rotatingBeam"|"searchBeam";
export type BeamMotion={mode:BeamMode;speed:number;reverse:boolean;arc:number;spot:number;reach:number};
export function movingProjection(kind:unknown):kind is MovingProjection{return kind==="rotatingBeam"||kind==="searchBeam";}
export function defaultBeamMotion(kind:MovingProjection):BeamMotion{
 return kind==="rotatingBeam"?{mode:"rotate",speed:24,reverse:false,arc:120,spot:12,reach:78}:{mode:"sweep",speed:18,reverse:false,arc:110,spot:12,reach:78};
}
const finite=(x:unknown,min:number,max:number):x is number=>typeof x==="number"&&Number.isFinite(x)&&x>=min&&x<=max;
export function parseBeamMotion(value:unknown,kind:MovingProjection):BeamMotion|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const x=value as Record<string,unknown>;
 if(!BEAM_MODES.includes(x.mode as BeamMode)||kind==="rotatingBeam"&&x.mode!=="rotate"||!finite(x.speed,1,90)||typeof x.reverse!=="boolean"||!finite(x.arc,10,360)||!finite(x.spot,3,35)||!finite(x.reach,20,95))return null;
 return {mode:x.mode as BeamMode,speed:Math.round(x.speed*10)/10,reverse:x.reverse,arc:Math.round(x.arc),spot:Math.round(x.spot),reach:Math.round(x.reach)};
}
// Same angular law as the shader. Sweep speed is the peak angular velocity
// for the sinusoidal mode; wander is bounded, not a random teleport.
export function beamOffset(m:BeamMotion,seconds:number,frozen=false){
 if(frozen||!Number.isFinite(seconds))return 0;
 const t=seconds*m.speed*(m.reverse?-1:1),half=m.arc/2;
 if(m.mode==="rotate")return ((t%360)+360)%360;
 const a=t/half;
 return half*(m.mode==="sweep"?Math.sin(a):.65*Math.sin(a)+.35*Math.sin(a*.47+Math.sin(a*.29)*.7));
}
export function beamSpot(outer:number,m:BeamMotion){
 const radius=outer*m.spot/100;
 return {radius,distance:Math.min(outer*m.reach/100,outer-radius)};
}
export const BEAM_MOTION_SHADER=`
vec2 movingBeamAxis(vec2 axis,vec3 motion,float seconds){
 float halfArc=max(0.08726646,motion.z);
 float travel=seconds*motion.y;
 float a=travel/halfArc;
 float offset=motion.x<0.5?mod(travel,6.28318530718):halfArc*(motion.x<1.5?sin(a):0.65*sin(a)+0.35*sin(a*0.47+sin(a*0.29)*0.7));
 float c=cos(offset),s=sin(offset);
 return vec2(axis.x*c-axis.y*s,axis.x*s+axis.y*c);
}
`;

// Shared discrete world clock for moving rule illumination and native vision.
export const lightMotionSeconds=(now:number)=>Math.floor((now-1767225600000)/200)*.2;
