export const FX_EVENT_KEY="fr.quentin.tactical-gm-suite/environment/event";
export const LOCAL_FX_REDUCE="fr.quentin.tactical-gm-suite/environment/reducedFx";
export const FLUID_KINDS=["none","water","pool","waterfall","lava","smoke","heat"] as const;
export const FILTER_KINDS=["none","frost","sepia","arcane","gloom","toxic"] as const;
export const EVENT_KINDS=["lightning","gust","magic","ash","mist"] as const;
export type ZoneFx={fluid:typeof FLUID_KINDS[number];filter:typeof FILTER_KINDS[number];intensity:number;speed:number;direction:number};
export type EnvironmentEvent={v:1;id:string;kind:typeof EVENT_KINDS[number];zoneId?:string;start:number;duration:number;intensity:number};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const int=(v:unknown,min:number,max:number):v is number=>typeof v==="number"&&Number.isInteger(v)&&v>=min&&v<=max;
const oneOf=<T extends string>(v:unknown,values:readonly T[]):v is T=>typeof v==="string"&&(values as readonly string[]).includes(v);
export const defaultZoneFx=():ZoneFx=>({fluid:"none",filter:"none",intensity:60,speed:100,direction:90});
export function parseZoneFx(value:unknown):ZoneFx|null{
 if(!record(value)||!oneOf(value.fluid,FLUID_KINDS)||!oneOf(value.filter,FILTER_KINDS)||!int(value.intensity,0,100)||!int(value.speed,0,200)||!int(value.direction,0,359))return null;
 return {fluid:value.fluid,filter:value.filter,intensity:value.intensity,speed:value.speed,direction:value.direction};
}
export function parseEvent(value:unknown):EnvironmentEvent|null{
 if(!record(value)||value.v!==1||typeof value.id!=="string"||!value.id.trim()||value.id.length>64||!oneOf(value.kind,EVENT_KINDS)||!int(value.start,0,Number.MAX_SAFE_INTEGER-60000)||!int(value.duration,3,60)||!int(value.intensity,0,100)||value.zoneId!==undefined&&(typeof value.zoneId!=="string"||!value.zoneId.trim()||value.zoneId.length>64))return null;
 return {v:1,id:value.id,kind:value.kind,start:value.start,duration:value.duration,intensity:value.intensity,...(typeof value.zoneId==="string"?{zoneId:value.zoneId}:{})};
}
export function eventTime(event:EnvironmentEvent|null,now:number){
 if(!event||!Number.isFinite(now))return {remaining:0,alpha:0,active:false};
 const elapsed=(now-event.start)/1000,remaining=Math.max(0,event.duration-Math.max(0,elapsed));
 if(elapsed<0||elapsed>=event.duration)return {remaining:0,alpha:0,active:false};
 const fade=Math.min(1.5,event.duration/3);
 const envelope=Math.min(1,elapsed/fade,remaining/fade);
 return {remaining,alpha:Math.round(envelope*event.intensity)/100,active:true};
}
export function futureEventDelay(event:EnvironmentEvent|null,now:number){
 const delay=event?event.start-now:0;
 return delay>0&&delay<=5000?delay:0;
}
