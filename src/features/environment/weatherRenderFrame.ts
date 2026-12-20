import type {EffectSettings,WeatherStyle} from "./weatherEffectSettings.ts";
import type {WeatherKind,WeatherScene} from "./weatherSceneModel.ts";
export type WeatherLayer={kind:WeatherKind;intensity:number;opacity:number;angle?:number;speed?:number;settings?:EffectSettings;style?:WeatherStyle};
export type WeatherRenderFrame=WeatherLayer[];
const horizontal=new Set<WeatherKind>(["wind","sand","fog","clouds","leaves","embers"]);
const falling=new Set<WeatherKind>(["rain","snow","hail"]);
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
export function weatherFrame(state:WeatherScene):WeatherRenderFrame{
 const active=(kind:WeatherKind)=>state.kinds.includes(kind)&&state.effects?.[kind]?.enabled!==false&&((!state.auto?state.effects?.[kind]?.intensity:undefined)??state.levels?.[kind]??state.intensity)>0;
 const standalone=active("lightning"),rainFlash=active("rain")&&(state.effects?.rain?.options?.lightning??0)>0;
 return state.kinds.flatMap(kind=>{
  const raw=state.effects?.[kind];
  const settings=(kind==="rain"&&standalone||kind==="hail"&&(standalone||rainFlash))&&(raw?.options?.lightning??0)>0?{...raw,options:{...raw?.options,lightning:0}}:raw;
  const intensity=(!state.auto?settings?.intensity:undefined)??state.levels?.[kind]??state.intensity;
  if(!intensity||settings?.enabled===false)return [];
  const wind=state.wind;
  const drift=wind!==undefined&&state.direction!==undefined&&wind>0;
  let angle:number|undefined,speed:number|undefined;
  if(drift&&horizontal.has(kind))angle=state.direction;
  if(drift&&falling.has(kind)){
   const radians=state.direction!*Math.PI/180;
   const tilt=clamp(wind/150,0,1)*Math.sin(radians)*60;
   angle=(180-tilt+360)%360;
  }
  if(wind!==undefined&&(horizontal.has(kind)||falling.has(kind)))speed=clamp((falling.has(kind)?1:.5)+wind/65,.25,3);
  return [{kind,intensity,opacity:1,angle:(!state.auto?settings?.direction:undefined)??angle,speed:(!state.auto&&settings?.speed!==undefined?settings.speed/100:undefined)??speed,...(settings?{settings}:{}),...(state.style?{style:state.style}:{})}];
 });
}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
export function blendWeatherFrames(from:WeatherRenderFrame,to:WeatherRenderFrame,progress:number):WeatherRenderFrame{
 const t=clamp(progress,0,1);if(t===0)return from;if(t===1)return to;
 const old=new Map(from.map(x=>[x.kind,x])),next=new Map(to.map(x=>[x.kind,x]));
 // Do not blend angle/speed: the upstream shader bases particle travel on an absolute clock.
 // Fade retired layers first, then introduce new layers, keeping the configured per-scope cap.
 const shared=to.filter(x=>old.has(x.kind)).map(x=>({...x,intensity:mix(old.get(x.kind)!.intensity,x.intensity,t),opacity:mix(old.get(x.kind)!.opacity,x.opacity,t)}));
 const changing=t<.5?from.filter(x=>!next.has(x.kind)).map(x=>({...x,opacity:x.opacity*(1-t*2)})):to.filter(x=>!old.has(x.kind)).map(x=>({...x,opacity:x.opacity*(t*2-1)}));
 return [...shared,...changing].filter(x=>x.opacity>.001);
}

// Settings, color, direction and style already take effect on the first
// reconciliation. Only changing layer membership/intensity/opacity needs
// the six-step envelope; don't repeat identical SDK reads for slider edits.
export function weatherNeedsTransition(from:WeatherRenderFrame,to:WeatherRenderFrame){
 if(from.length!==to.length)return true;
 const previous=new Map(from.map(l=>[l.kind,l]));
 return to.some(l=>{const old=previous.get(l.kind);return !old||old.intensity!==l.intensity||old.opacity!==l.opacity;});
}
