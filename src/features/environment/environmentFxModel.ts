import {parseAtmosphere,type Atmosphere} from "./atmosphereModel.ts";
import {validHex} from "./colorGradeModel.ts";
import {parseFluidFeatures,type FluidFeature} from "./fluidFeatureModel.ts";
import {parseFlowPath,type FlowPath} from "./fluidFlowModel.ts";
import {parseFlowBranches} from "./fluidNetworkModel.ts";
export const FX_EVENT_KEY="fr.quentin.tactical-gm-suite/environment/event";
export const LOCAL_FX_REDUCE="fr.quentin.tactical-gm-suite/environment/reducedFx";
export const FLUID_KINDS=["none","water","pool","waterfall","lava","smoke","heat","ocean","magicFluid"] as const;
export const FILTER_KINDS=["none","frost","sepia","arcane","gloom","toxic","custom"] as const;
export const EVENT_KINDS=["lightning","gust","magic","ash","mist","rain","frost","sparks","smoke","sand","leaves"] as const;
export type FluidSurface={scale:number;waves:number;foam:number};
export type FluidShore={width:number;foam:number;slow:number};
export const defaultFluidShore=():FluidShore=>({width:25,foam:60,slow:35});
export type FluidAppearance={base:string;highlight:string;crest:string;depth:number;opacity:number};
export type ZoneFx={fluid:typeof FLUID_KINDS[number];filter:typeof FILTER_KINDS[number];intensity:number;speed:number;direction:number;surface?:FluidSurface;weatherResponse?:number;flow?:FlowPath;branches?:FlowPath[];features?:FluidFeature[];shore?:FluidShore;appearance?:FluidAppearance;filterStyle?:{color:string;opacity:number};atmosphere?:Atmosphere};
export type EventStep={kind:typeof EVENT_KINDS[number];duration:number;intensity:number;fadeMs?:number};
export const EVENT_ORIGINS=["manual","calendar","context"] as const;
export type EnvironmentEvent=EventStep&{v:1;id:string;zoneId?:string;start:number;steps?:EventStep[];origin?:typeof EVENT_ORIGINS[number]};
export const MAX_EVENT_STEPS=4,MAX_EVENT_SECONDS=180;
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const int=(v:unknown,min:number,max:number):v is number=>typeof v==="number"&&Number.isInteger(v)&&v>=min&&v<=max;
const oneOf=<T extends string>(v:unknown,values:readonly T[]):v is T=>typeof v==="string"&&(values as readonly string[]).includes(v);
export const defaultZoneFx=():ZoneFx=>({fluid:"none",filter:"none",intensity:60,speed:100,direction:90});
export function isLiquid(kind:ZoneFx["fluid"]){return kind==="water"||kind==="pool"||kind==="waterfall"||kind==="lava"||kind==="ocean"||kind==="magicFluid";}
export function supportsFlow(kind:ZoneFx["fluid"]){return kind==="water"||kind==="waterfall"||kind==="lava"||kind==="magicFluid";}
export function isWeatherWater(kind:ZoneFx["fluid"]){return kind==="water"||kind==="pool"||kind==="waterfall"||kind==="ocean";}
export function supportsWeatherResponse(kind:ZoneFx["fluid"]){return isWeatherWater(kind)||kind==="smoke";}
export function surfaceDefaults(kind:ZoneFx["fluid"]):FluidSurface{
 switch(kind){
  case "water":return {scale:100,waves:55,foam:25};
  case "pool":return {scale:125,waves:20,foam:5};
  case "waterfall":return {scale:75,waves:75,foam:65};
  case "lava":return {scale:160,waves:35,foam:15};
  case "ocean":return {scale:180,waves:80,foam:55};
  case "magicFluid":return {scale:100,waves:65,foam:35};
  default:return {scale:100,waves:0,foam:0};
 }
}
export function parseZoneFx(value:unknown):ZoneFx|null{
 if(!record(value)||!oneOf(value.fluid,FLUID_KINDS)||!oneOf(value.filter,FILTER_KINDS)||!int(value.intensity,0,100)||!int(value.speed,0,200)||!int(value.direction,0,359))return null;
 const atmosphere=value.atmosphere===undefined?undefined:parseAtmosphere(value.atmosphere);if(atmosphere===null)return null;
 let filterStyle:ZoneFx["filterStyle"];
 if(value.filterStyle!==undefined){const s=value.filterStyle;if(value.filter==="none"||!record(s)||!validHex(s.color)||!int(s.opacity,0,100))return null;filterStyle={color:s.color,opacity:s.opacity};}
 if(value.filter==="custom"&&!filterStyle)return null;
 if(value.weatherResponse!==undefined&&(!supportsWeatherResponse(value.fluid)||!int(value.weatherResponse,0,100)))return null;
 const features=value.features===undefined?undefined:parseFluidFeatures(value.features);
 if(features===null||features?.length&&!isLiquid(value.fluid))return null;
 const flow=value.flow===undefined?undefined:parseFlowPath(value.flow);
 if(flow===null||flow?.junction||flow&&!supportsFlow(value.fluid))return null;
 const branches=value.branches===undefined?undefined:parseFlowBranches(value.branches,flow??undefined);
 if(branches===null)return null;
 let appearance:FluidAppearance|undefined;
 if(value.appearance!==undefined){
  const a=value.appearance,hex=(c:unknown):c is string=>typeof c==="string"&&/^#[0-9a-f]{6}$/.test(c);
  if(!isLiquid(value.fluid)||!record(a)||!hex(a.base)||!hex(a.highlight)||!hex(a.crest)||!int(a.depth,0,100)||!int(a.opacity,0,100))return null;
  appearance={base:a.base,highlight:a.highlight,crest:a.crest,depth:a.depth,opacity:a.opacity};
 }
 let shore:FluidShore|undefined;
 if(value.shore!==undefined){
  const s=value.shore;
  if(!isLiquid(value.fluid)||!record(s)||!int(s.width,5,100)||!int(s.foam,0,100)||!int(s.slow,0,100))return null;
  shore={width:s.width,foam:s.foam,slow:s.slow};
 }
 let surface:FluidSurface|undefined;
 if(value.surface!==undefined){
  const s=value.surface;
  if(!isLiquid(value.fluid)||!record(s)||!int(s.scale,25,300)||!int(s.waves,0,100)||!int(s.foam,0,100))return null;
  surface={scale:s.scale,waves:s.waves,foam:s.foam};
 }
 return {fluid:value.fluid,filter:value.filter,intensity:value.intensity,speed:value.speed,direction:value.direction,...(surface?{surface}:{}),...(flow?{flow}:{}),...(branches?.length?{branches}:{}),...(features?.length?{features}:{}),...(shore?{shore}:{}),...(appearance?{appearance}:{}),...(filterStyle?{filterStyle}:{}),...(atmosphere?{atmosphere}:{}),...(typeof value.weatherResponse==="number"&&value.weatherResponse>0?{weatherResponse:value.weatherResponse}:{})};
}
export function parseEventStep(value:unknown):EventStep|null{
 if(!record(value)||!oneOf(value.kind,EVENT_KINDS)||!int(value.duration,3,60)||!int(value.intensity,0,100))return null;
 if(value.fadeMs!==undefined&&!int(value.fadeMs,500,Math.min(5000,value.duration*500)))return null;
 return {kind:value.kind,duration:value.duration,intensity:value.intensity,...(typeof value.fadeMs==="number"?{fadeMs:value.fadeMs}:{})};
}
export function parseEvent(value:unknown):EnvironmentEvent|null{
 if(!record(value)||value.v!==1||typeof value.id!=="string"||!value.id.trim()||value.id.length>64||!int(value.start,0,Number.MAX_SAFE_INTEGER-MAX_EVENT_SECONDS*1000)||value.zoneId!==undefined&&(typeof value.zoneId!=="string"||!value.zoneId.trim()||value.zoneId.length>64))return null;
 if(value.origin!==undefined&&!oneOf(value.origin,EVENT_ORIGINS))return null;
 const first=parseEventStep(value);if(!first)return null;
 let steps:EventStep[]|undefined;
 if(value.steps!==undefined){
  if(!Array.isArray(value.steps)||value.steps.length<1||value.steps.length>=MAX_EVENT_STEPS)return null;
  steps=[];for(const raw of value.steps){const s=parseEventStep(raw);if(!s)return null;steps.push(s);}
  if(first.duration+steps.reduce((n,s)=>n+s.duration,0)>MAX_EVENT_SECONDS)return null;
 }
 return {v:1,id:value.id,...first,start:value.start,...(oneOf(value.origin,EVENT_ORIGINS)?{origin:value.origin}:{}),...(typeof value.zoneId==="string"?{zoneId:value.zoneId}:{}),...(steps?{steps}:{})};
}
export function eventSteps(event:EnvironmentEvent):EventStep[]{
 const {kind,duration,intensity,fadeMs}=event;
 return [{kind,duration,intensity,...(fadeMs!==undefined?{fadeMs}:{})},...(event.steps??[])];
}
export function eventDuration(event:EnvironmentEvent){return eventSteps(event).reduce((n,s)=>n+s.duration,0);}
// Reserve the same bounded future-start window accepted by the renderer.
export function eventReserved(event:EnvironmentEvent|null,now:number){
 return !!event&&Number.isFinite(now)&&event.start<=now+5000&&now<event.start+eventDuration(event)*1000;
}
export function eventPlayback(event:EnvironmentEvent|null,now:number){
 const inactive={event:null as EnvironmentEvent|null,index:-1,count:0,remaining:0,stepRemaining:0,alpha:0,active:false};
 if(!event||!Number.isFinite(now)||now<event.start)return inactive;
 const steps=eventSteps(event),end=event.start+eventDuration(event)*1000;
 if(now>=end)return inactive;
 let start=event.start;
 for(let index=0;index<steps.length;index++){
  const step=steps[index],next=start+step.duration*1000;
  if(now<next){
   const active:EnvironmentEvent={v:1,id:event.id,...step,start,...(event.origin?{origin:event.origin}:{}),...(event.zoneId?{zoneId:event.zoneId}:{})};
   const phase=eventTime(active,now);
   return {event:active,index,count:steps.length,remaining:(end-now)/1000,stepRemaining:phase.remaining,alpha:phase.alpha,active:phase.active};
  }
  start=next;
 }
 return inactive;
}
export function eventTime(event:EnvironmentEvent|null,now:number){
 if(!event||!Number.isFinite(now))return {remaining:0,alpha:0,active:false};
 const elapsed=(now-event.start)/1000,remaining=Math.max(0,event.duration-Math.max(0,elapsed));
 if(elapsed<0||elapsed>=event.duration)return {remaining:0,alpha:0,active:false};
 const fade=event.fadeMs!==undefined?event.fadeMs/1000:Math.min(1.5,event.duration/3);
 const envelope=Math.min(1,elapsed/fade,remaining/fade);
 const eased=envelope*envelope*(3-2*envelope);
 return {remaining,alpha:eased*event.intensity/100,active:true};
}
export function futureEventDelay(event:EnvironmentEvent|null,now:number){
 const delay=event?event.start-now:0;
 return delay>0&&delay<=5000?delay:0;
}


// Only the fade envelope changes on the CPU; the shader's own clock keeps
// animating at full speed. Skip the constant-opacity plateau, but always
// wake at the next fade/step boundary. Use absolute wall-clock time.
export function nextFxEventDelay(step:EnvironmentEvent,now:number):number{
 if(!Number.isFinite(now))return 80;
 const end=step.start+step.duration*1000;
 const fade=step.fadeMs??Math.min(1500,step.duration*1000/3);
 const fadeInEnd=step.start+fade,fadeOutStart=end-fade;
 if(now<step.start)return Math.max(1,step.start-now);
 if(now>=end)return 1;
 if(now<fadeInEnd)return Math.max(1,Math.min(80,fadeInEnd-now));
 if(now<fadeOutStart)return Math.max(1,Math.ceil(fadeOutStart-now));
 return Math.max(1,Math.min(80,end-now));
}
