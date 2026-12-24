// A local, normalized miniature. Reuses the real light falloff, beam
// motion and FX settings; it is not a GPU/fog or wall-render validation.
import {lightFalloff,coneFalloff} from "./lightVisualModel.ts";
import {beamOffset,beamSpot} from "./lightBeamMotion.ts";
import {lightOptics} from "./lightOpticsModel.ts";
import {activeLightEffects,lightFxSettings} from "./lightFxModel.ts";
import type {LightSource,LightPoint} from "./lightModel.ts";
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const tau=2*Math.PI;
const fract=(n:number)=>n-Math.floor(n);
const seed=(n:number)=>fract(Math.sin(n*127.1+311.7)*43758.5453);
export const PREVIEW_WIDTH=160,PREVIEW_HEIGHT=100;
export function catalogPreviewFrame(light:LightSource,seconds:number,frozen=false){
 const t=frozen||!Number.isFinite(seconds)?0:seconds,clock=t*(light.animationSpeed??1),strength=(light.animationStrength??100)/100;
 let wave=1;
 if(light.animation!=="steady"){
  const s=.5+.5*Math.sin(clock*1.7);
  switch(light.animation){
   case "flicker":case "candleFlicker":case "campfireFlicker":case "windFlame":case "embersGlow":
    wave=.68+.22*Math.sin(clock*3.1)+.10*Math.sin(clock*8.7);break;
   case "unstableNeon":wave=.45+.55*Math.pow(.5+.5*Math.sin(clock*2.7),2);break;
   case "arcaneSurge":wave=.38+.62*Math.pow(s,3);break;
   case "heartbeat":wave=.5+.5*Math.pow(.5+.5*Math.sin(clock*3),5);break;
   default:wave=.48+.52*s;
  }
 }
 const motion=1-strength*(1-clamp(wave)),extended=light.length??0,ratio=light.outer>0?extended/light.outer/2:0;
 const half=Math.min(25,36*Math.max(0,ratio)/(1+Math.max(0,ratio))),outer=43-half*.55;
 const angle=(light.direction+(light.beamMotion?beamOffset(light.beamMotion,t,frozen):0))*Math.PI/180;
 const axis={x:Math.sin(angle),y:-Math.cos(angle)},side={x:-axis.y,y:axis.x};
 const center={x:PREVIEW_WIDTH/2,y:PREVIEW_HEIGHT/2};
 const spot=light.projection==="searchBeam"&&light.beamMotion?beamSpot(outer,light.beamMotion):undefined;
 return {center,axis,side,outer,bright:outer*clamp(light.bright/light.outer),half,motion,spot,halo:lightOptics(light).halo/100,clock:t};
}
export function catalogPreviewField(l:LightSource,frame:ReturnType<typeof catalogPreviewFrame>,p:LightPoint){
 const {center,axis,side,half,outer,bright,motion,spot}=frame;
 let x=p.x-center.x,y=p.y-center.y;
 if(l.projection==="hearth"){const d=Math.hypot(x,y);if(d>0){const k=Math.max(0,1-half/d);x*=k;y*=k;}}
 if(l.projection==="line"||l.projection==="wall"||l.projection==="windowBeam"){const n=Math.max(-half,Math.min(half,x*side.x+y*side.y));x-=side.x*n;y-=side.y*n;}
 const distance=Math.hypot(x,y),cone=l.shape==="cone"&&distance>.00001?coneFalloff((x*axis.x+y*axis.y)/distance,Math.cos(l.coneAngle*Math.PI/360)):1;
 let field=lightFalloff(distance,bright,outer,l.diffusion??50)*cone;
 if(spot){const d=Math.hypot(x-axis.x*spot.distance,y-axis.y*spot.distance);field=Math.max(field*.42,clamp(1-d/spot.radius));}
 return clamp(field*motion*l.intensity/100);
}
export type CatalogParticle={kind:string;family:number;x:number;y:number;size:number;alpha:number;color:string;phase:number};
export function catalogPreviewParticles(l:LightSource,frame:ReturnType<typeof catalogPreviewFrame>):CatalogParticle[]{
 return activeLightEffects(l).flatMap((fx,j)=>{
  const s=lightFxSettings(fx,l.color),count=Math.min(14,Math.ceil(s.density/8));
  return Array.from({length:count},(_,i)=>{
   const n=i+37*j+1,phase=seed(n+19),age=fract(phase+frame.clock*(.08+s.speed/160)*Math.max(.3,Math.abs(s.flow))),a=seed(n)*tau;
   const cone=l.shape==="cone",spread=cone?(seed(n+7)-.5)*l.coneAngle*Math.PI/180:a;
   const direction=cone?Math.atan2(frame.axis.y,frame.axis.x)+spread:a;
   const radius=frame.outer*s.radius/100*(.12+.80*age),offset=(seed(n+11)-.5)*frame.half*2;
   let x=frame.center.x+Math.cos(direction)*radius,y=frame.center.y+Math.sin(direction)*radius;
   if(l.projection==="line"||l.projection==="windowBeam"||l.projection==="wall"){x+=frame.side.x*offset;y+=frame.side.y*offset;}
   if(l.projection==="hearth"){x+=Math.cos(a)*frame.half*.5;y+=Math.sin(a)*frame.half*.5;}
   const field=catalogPreviewField(l,frame,{x,y});
   return {kind:fx.kind,family:s.family,x,y,size:.55+s.size/100*(s.family===2?5:1.8),alpha:clamp(field*Math.sin(age*Math.PI)*s.intensity/100*1.7),color:s.color,phase};
  }).filter(p=>p.alpha>.005);
 });
}
