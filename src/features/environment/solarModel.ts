import {naturalSolarTint} from "./solarAtmosphereModel.ts";
import {phaseLight,type CalendarClimate,type DayPhase,type LightLevel} from "./environmentModel.ts";
import {parseColorGrade,type ColorGrade} from "./colorGradeModel.ts";
import {parseSolarCycles,selectSolarCycle,advancedSolarGrade,type SolarCycleProfile} from "./solarCycleModel.ts";
import {parseMoonProfiles,combineMoonLight,tintMoonlight,type MoonProfile} from "./moonLightModel.ts";
import {readClockRate,type ClockRate} from "../calendar/vendor/calendar/autoClockModel.ts";
export const SOLAR_SCENE_KEY="fr.quentin.tactical-gm-suite/environment/solar";
export type SolarHours={sunrise:number;sunset:number};
export type SolarGrade={brightness:number;tint:[number,number,number];saturation:number;phase:DayPhase;moon:number;rulesLight?:LightLevel};
export type SolarSceneType="auto"|"outside"|"inside"|"underground";
export type SolarScene={v:1;mode:"off"|"manual"|"auto";owner?:string;clockRate?:ClockRate;minute:number;moons:boolean;weather:boolean;indoor:boolean;sceneType?:SolarSceneType;profiles:Array<{id:string;sunrise:number;sunset:number}>;grade?:SolarGrade;colorGrade?:ColorGrade;cycles?:SolarCycleProfile[];moonProfiles?:MoonProfile[]};
export const defaultSolarHours=(id?:string):SolarHours=>id==="summer"?{sunrise:5,sunset:21}:id==="winter"?{sunrise:8,sunset:16}:id==="autumn"?{sunrise:7,sunset:18}:{sunrise:6,sunset:18};
export const emptySolar=():SolarScene=>({v:1,mode:"off",minute:720,moons:true,weather:true,indoor:false,profiles:[]});
const finite=(x:unknown,min:number,max:number):x is number=>typeof x==="number"&&Number.isFinite(x)&&x>=min&&x<=max;
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const phases=["dawn","day","dusk","night","indoor"];
export const validSolarHours=(x:unknown):x is SolarHours=>record(x)&&finite(x.sunrise,1,11)&&finite(x.sunset,13,23);
export function parseSolar(value:unknown):SolarScene{
 if(!record(value)||value.v!==1||typeof value.mode!=="string"||!["off","manual","auto"].includes(value.mode)||!finite(value.minute,0,1439)||!Number.isInteger(value.minute)||typeof value.moons!=="boolean"||typeof value.weather!=="boolean"||typeof value.indoor!=="boolean"||!Array.isArray(value.profiles)||value.profiles.length>13)return emptySolar();
 const profiles:SolarScene["profiles"]=[];
 for(const p of value.profiles){
  if(!record(p)||typeof p.id!=="string"||!p.id||p.id.length>128)return emptySolar();
  const id=p.id;
  if(!validSolarHours(p)||profiles.some(x=>x.id===id))return emptySolar();
  profiles.push({id,sunrise:p.sunrise,sunset:p.sunset});
 }
 if(profiles.filter(p=>p.id!=="*").length>12)return emptySolar();
 const mode=value.mode as SolarScene["mode"],owner=value.owner;
 if(mode==="auto"&&(typeof owner!=="string"||!owner.trim()||owner.length>128))return emptySolar();
 const result:SolarScene={v:1,mode,minute:value.minute,moons:value.moons,weather:value.weather,indoor:value.indoor,profiles};
 if(value.sceneType!==undefined){if(typeof value.sceneType!=="string"||!["auto","outside","inside","underground"].includes(value.sceneType))return emptySolar();result.sceneType=value.sceneType as SolarSceneType;}
 if(mode==="auto"){result.owner=owner as string;if(value.clockRate!==undefined){const rate=readClockRate(value.clockRate);if(rate===null)return emptySolar();if(rate!==0)result.clockRate=rate;}}
 if(value.colorGrade!==undefined){const colorGrade=parseColorGrade(value.colorGrade);if(!colorGrade)return emptySolar();result.colorGrade=colorGrade;}
 if(value.cycles!==undefined){const cycles=parseSolarCycles(value.cycles);if(!cycles)return emptySolar();result.cycles=cycles;}
 if(value.moonProfiles!==undefined){const moonProfiles=parseMoonProfiles(value.moonProfiles);if(!moonProfiles)return emptySolar();result.moonProfiles=moonProfiles;}
 const g=value.grade;
 if(g!==undefined){
  if(!record(g)||!finite(g.brightness,0,1)||!finite(g.saturation,0,1)||!finite(g.moon,0,100)||typeof g.phase!=="string"||!phases.includes(g.phase)||!Array.isArray(g.tint)||g.tint.length!==3||!g.tint.every(x=>finite(x,0,1)))return emptySolar();
  if(g.rulesLight!==undefined&&!(g.phase==="day"&&(g.rulesLight==="bright"||g.rulesLight==="dim")||g.phase==="night"&&(g.rulesLight==="dark"||g.rulesLight==="dim")||g.phase==="indoor"&&g.rulesLight==="dark"||(g.phase==="dawn"||g.phase==="dusk")&&g.rulesLight==="dim"))return emptySolar();
  result.grade={brightness:g.brightness,tint:[g.tint[0],g.tint[1],g.tint[2]],saturation:g.saturation,phase:g.phase as DayPhase,moon:g.moon,...(g.rulesLight!==undefined?{rulesLight:g.rulesLight as LightLevel}:{})};
 }
 return result;
}
// Legacy scenes retain their previous behavior without changing stored data.
export const solarSceneType=(s:SolarScene):SolarSceneType=>s.sceneType??(s.indoor?"underground":"auto");
const caveBiome=(id?:string)=>id==="cave"||id==="underground";
export const solarCycleBiome=(s:SolarScene,id?:string)=>solarSceneType(s)==="outside"&&caveBiome(id)?undefined:id;
export function setSolarSceneType(s:SolarScene,sceneType:SolarSceneType,climate?:CalendarClimate):SolarScene{
 const next={...s,sceneType,indoor:sceneType==="inside"||sceneType==="underground"};
 // Publish the new grade atomically when Calendar data is available. If it
 // is missing, never retain a stale underground/day grade from the old type.
 if(next.mode==="auto")return {...next,grade:climate||next.indoor?deriveSolar(next,climate):undefined};
 return {...next,grade:undefined};
}
export function solarHours(state:SolarScene,id?:string):SolarHours{
 return state.profiles.find(p=>p.id===id)??state.profiles.find(p=>p.id==="*")??defaultSolarHours(id);
}
export function updateSolarHours(state:SolarScene,id:string,hours:SolarHours|null):SolarScene|null{
 if(!id||id.length>128||hours&&!validSolarHours(hours))return null;
 const profiles=state.profiles.filter(p=>p.id!==id);
 if(hours)profiles.push({id,sunrise:hours.sunrise,sunset:hours.sunset});
 if(profiles.filter(p=>p.id!=="*").length>12)return null;
 return {...state,profiles};
}
const clamp=(x:number,min=0,max=1)=>Math.max(min,Math.min(max,x));
const round=(x:number)=>Math.round(x*100)/100;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const ease=(t:number)=>{const x=clamp(t);return x*x*(3-2*x);};
const sky:Record<string,number>={cloudy:.9,overcast:.75,fog:.8,seaFog:.75,lightRain:.85,heavyRain:.7,storm:.6,tempest:.5,snow:.85,blizzard:.6,sandstorm:.55,monsoon:.65,volcanicAsh:.55};
const neutral:SolarGrade={brightness:1,tint:[1,1,1],saturation:1,phase:"day",moon:0};
export const neutralSolarGrade=()=>({...neutral,tint:[...neutral.tint] as SolarGrade["tint"]});
// Game-light policy, deliberately independent of artistic brightness, tint,
 // and contrast. Thresholds are TGM defaults, not universal tabletop rules.
 export function naturalRulesLight(phase:DayPhase,moon:number,cloud:number):LightLevel{
  if(phase==="day"&&Number.isFinite(cloud)&&cloud<=.6)return "dim";
  if(phase==="night"&&Number.isFinite(moon)&&moon>=75)return "dim";
  return phaseLight(phase);
 }
 export function solarRulesLight(state:SolarScene):LightLevel|null{
  const grade=state.mode==="manual"?deriveSolar(state):state.mode==="auto"?state.grade:undefined;
  return grade?(state.mode==="auto"?grade.rulesLight??phaseLight(grade.phase):phaseLight(grade.phase)):null;
 }
 export function deriveSolar(state:SolarScene,climate?:CalendarClimate):SolarGrade{
 const auto=state.mode==="auto"&&climate!==undefined;
 const hour=auto?climate.hour+climate.minute/60:state.minute/60;
 const h=Number.isFinite(hour)?clamp(hour,0,24):12;
 const {sunrise,sunset}=solarHours(state,auto?climate.seasonId:undefined);
 const type=solarSceneType(state),indoor=type==="inside"||type==="underground"||type==="auto"&&auto&&caveBiome(climate.biomeId);
 const legacyMoon=auto&&state.moons&&finite(climate.moonIllumination,0,100)?climate.moonIllumination:0;
 const cloud=auto&&state.weather?(sky[climate.weatherState??""]??1):1;
 const moonLight=auto&&state.moons&&!indoor&&state.moonProfiles!==undefined?combineMoonLight(climate.moonSignals,state.moonProfiles,h*60,cloud):undefined;
 const moon=moonLight?.illumination??legacyMoon;
 const cycle=selectSolarCycle(state.cycles??[],auto?climate.seasonId:undefined,auto?solarCycleBiome(state,climate.biomeId):undefined);
 const effectiveMoon=moonLight?.illumination??legacyMoon*cloud;
 const withRules=(grade:SolarGrade):SolarGrade=>auto?{...grade,rulesLight:naturalRulesLight(grade.phase,effectiveMoon,cloud)}:grade;
 if(cycle)return withRules(advancedSolarGrade(cycle,h,indoor,moon,cloud,moonLight));
 if(indoor)return withRules(type==="inside"?{brightness:.5,tint:[.96,.95,.92],saturation:.85,phase:"indoor",moon:0}:{brightness:.36,tint:[.83,.88,1],saturation:.65,phase:"indoor",moon:0});
 const sunlight=h<sunrise?ease((h-(sunrise-1))/1):h<sunrise+1?mix(.55,1,ease(h-sunrise)):h<=sunset-1?1:h<sunset?mix(1,.55,ease(h-(sunset-1))):.55*(1-ease(h-sunset));
 // Match the mechanical preview periods; smooth artistic brightness is independent.
 const phase:DayPhase=h>=sunrise-1&&h<sunrise?"dawn":h>=sunrise&&h<sunset?"day":h>=sunset&&h<sunset+1?"dusk":"night";
 // A continuous curve at the exact sunrise boundary (0.55 at sunrise).
 const sun=h<sunrise?sunlight*.55:sunlight;
 const night=.32+.27*moon/100;
 const brightness=round(clamp(mix(night*mix(.65,1,cloud),cloud,sun)));
 // Color evolves independently of mechanical phase boundaries and brightness.
 const tint=naturalSolarTint(h,{sunrise,sunset}).map(round) as SolarGrade["tint"];
 return withRules({brightness,tint:tintMoonlight(tint,moonLight,1-sun),saturation:round(mix(.52,1,sun)),phase,moon});
}
// Configuration-only signature: publishing the derived grade must not trigger another Calendar read.
export function solarSyncKey(state:SolarScene){
 const {grade:_grade,colorGrade:_colorGrade,...config}=state;
 return JSON.stringify(state.mode==="auto"?{...config,minute:0}:config);
}
export function blendSolar(a:SolarGrade,b:SolarGrade,t:number):SolarGrade{
 const p=clamp(t);
 return {...b,brightness:mix(a.brightness,b.brightness,p),saturation:mix(a.saturation,b.saturation,p),tint:[mix(a.tint[0],b.tint[0],p),mix(a.tint[1],b.tint[1],p),mix(a.tint[2],b.tint[2],p)]};
}
