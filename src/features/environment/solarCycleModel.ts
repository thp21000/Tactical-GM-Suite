import type {DayPhase} from "./environmentModel.ts";
import {validHex,colorChannels} from "./colorGradeModel.ts";
import {tintMoonlight,type MoonLight} from "./moonLightModel.ts";
export const SOLAR_LOOK_PHASES=["dawn","day","dusk","night","indoor"] as const;
export type SolarLook={brightness:number;tint:string;saturation:number};
export type SolarCycle={sunrise:number;sunset:number;dawnMinutes:number;duskMinutes:number;looks:Record<DayPhase,SolarLook>};
export type SolarCycleProfile={seasonId?:string;biomeId?:string;cycle:SolarCycle};
export const MAX_SOLAR_CYCLES=12;
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const number=(x:unknown,min:number,max:number):x is number=>typeof x==="number"&&Number.isFinite(x)&&x>=min&&x<=max;
const int=(x:unknown,min:number,max:number):x is number=>number(x,min,max)&&Number.isInteger(x);
const id=(x:unknown):x is string=>typeof x==="string"&&x.trim().length>0&&x.length<=128;
export function defaultSolarCycle(hours:{sunrise:number;sunset:number}={sunrise:6,sunset:18}):SolarCycle{
 const look=(brightness:number,tint:string,saturation:number)=>({brightness,tint,saturation});
 return {...hours,dawnMinutes:60,duskMinutes:60,looks:{dawn:look(69,"#ffe1cf",76),day:look(100,"#ffffff",100),dusk:look(69,"#ffd1b8",76),night:look(32,"#c2dbff",52),indoor:look(36,"#d4e0ff",65)}};
}
export function parseSolarCycle(x:unknown):SolarCycle|null{
 if(!record(x)||!number(x.sunrise,1,11)||!number(x.sunset,13,23)||!int(x.dawnMinutes,15,180)||!int(x.duskMinutes,15,180)||!record(x.looks))return null;
 const dawn=x.dawnMinutes/60,dusk=x.duskMinutes/60;
 if(x.sunrise-dawn<0||x.sunset+dusk>24||x.sunrise+dawn>x.sunset-dusk)return null;
 const looks={} as SolarCycle["looks"];
 for(const p of SOLAR_LOOK_PHASES){
  const l=x.looks[p];if(!record(l)||!int(l.brightness,0,100)||!int(l.saturation,0,100)||!validHex(l.tint))return null;
  looks[p]={brightness:l.brightness,tint:l.tint,saturation:l.saturation};
 }
 return {sunrise:x.sunrise,sunset:x.sunset,dawnMinutes:x.dawnMinutes,duskMinutes:x.duskMinutes,looks};
}
export const cycleScopeKey=(p:Pick<SolarCycleProfile,"seasonId"|"biomeId">)=>JSON.stringify([p.seasonId??null,p.biomeId??null]);
export function parseSolarCycles(x:unknown):SolarCycleProfile[]|null{
 if(!Array.isArray(x)||x.length>MAX_SOLAR_CYCLES)return null;
 const result:SolarCycleProfile[]=[];
 for(const raw of x){
  if(!record(raw)||raw.seasonId!==undefined&&!id(raw.seasonId)||raw.biomeId!==undefined&&!id(raw.biomeId))return null;
  const cycle=parseSolarCycle(raw.cycle);if(!cycle)return null;
  const p={...(typeof raw.seasonId==="string"?{seasonId:raw.seasonId}:{}),...(typeof raw.biomeId==="string"?{biomeId:raw.biomeId}:{}),cycle};
  if(result.some(q=>cycleScopeKey(q)===cycleScopeKey(p)))return null;result.push(p);
 }
 return result;
}
export function selectSolarCycle(profiles:readonly SolarCycleProfile[],seasonId?:string,biomeId?:string){
 return profiles.filter(p=>(p.seasonId===undefined||p.seasonId===seasonId)&&(p.biomeId===undefined||p.biomeId===biomeId))
 .sort((a,b)=>(b.seasonId?1:0)+(b.biomeId?2:0)-(a.seasonId?1:0)-(a.biomeId?2:0))[0]?.cycle;
}
export function updateSolarCycles(profiles:readonly SolarCycleProfile[],scope:Pick<SolarCycleProfile,"seasonId"|"biomeId">,cycle:SolarCycle|null){
 return parseSolarCycles([...profiles.filter(p=>cycleScopeKey(p)!==cycleScopeKey(scope)),...(cycle?[{...scope,cycle}]:[])]);
}
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const round=(x:number)=>Math.round(clamp(x)*100)/100;
export function advancedSolarGrade(c:SolarCycle,h:number,indoor:boolean,moon:number,cloud:number,moonLight?:MoonLight){
 const rise=c.sunrise,set=c.sunset,dawn=c.dawnMinutes/60,dusk=c.duskMinutes/60;
 const phase:DayPhase=indoor?"indoor":h>=rise-dawn&&h<rise?"dawn":h>=rise&&h<set?"day":h>=set&&h<set+dusk?"dusk":"night";
 let a:DayPhase=phase,b:DayPhase=phase,t=0;
 if(!indoor){
  if(h>=rise-dawn&&h<rise){a="night";b="dawn";t=(h-rise+dawn)/dawn;}
  else if(h>=rise&&h<rise+dawn){a="dawn";b="day";t=(h-rise)/dawn;}
  else if(h>=set-dusk&&h<set){a="day";b="dusk";t=(h-set+dusk)/dusk;}
  else if(h>=set&&h<set+dusk){a="dusk";b="night";t=(h-set)/dusk;}
 }
 const p=clamp(t),ease=p*p*(3-2*p),mix=(x:number,y:number)=>x+(y-x)*ease;
 const l=c.looks[a],r=c.looks[b],lc=colorChannels(l.tint),rc=colorChannels(r.tint);
 const light=(k:DayPhase)=>clamp(c.looks[k].brightness/100+(k==="night"?0.27*moon/100:0))*(k==="indoor"?1:k==="night"?.65+.35*cloud:cloud);
 const nightWeight=mix(a==="night"?1:0,b==="night"?1:0);
 const tint:[number,number,number]=[round(mix(lc.x,rc.x)),round(mix(lc.y,rc.y)),round(mix(lc.z,rc.z))];
 return {phase,moon:indoor?0:moon,brightness:round(mix(light(a),light(b))),tint:tintMoonlight(tint,moonLight,nightWeight),saturation:round(mix(l.saturation,r.saturation)/100)};
}
