// Pure simulation. Ambient proposals are not automatic rules adjudication.
export type LightLevel="bright"|"dim"|"dark";
export type DayPhase="dawn"|"day"|"dusk"|"night"|"indoor";
export const phaseLight=(phase:DayPhase):LightLevel=>phase==="day"?"bright":phase==="dawn"||phase==="dusk"?"dim":"dark";
export type WeatherEffect="rain"|"snow"|"wind"|"fog"|"clouds"|"sand"|"ash"|"lightning";
import type {MoonSignal} from "./moonLightModel.ts";
export type CalendarClimate={absoluteDay:number;hour:number;minute:number;biomeId:string;seasonId?:string;weatherState?:string;temperature?:number;windSpeed?:number;windDirection?:string;rain?:number;moonIllumination?:number;moonSignals?:MoonSignal[]};
const effects:Record<string,readonly WeatherEffect[]>={
 clear:[],cloudy:["clouds"],overcast:["clouds"],fog:["fog"],lightRain:["rain"],heavyRain:["rain"],storm:["rain","wind","lightning"],snow:["snow"],strongWind:["wind"],tempest:["rain","wind","lightning"],blizzard:["snow","wind"],sandstorm:["sand","wind"],monsoon:["rain","wind"],seaFog:["fog"],volcanicAsh:["ash"]
};
export function deriveEnvironment(climate:CalendarClimate, daylight={sunrise:6,sunset:18}){
 const indoor=climate.biomeId==="cave"||climate.biomeId==="underground";
 const time=climate.hour+climate.minute/60;
 const phase:DayPhase=indoor?"indoor":time>=daylight.sunrise-1&&time<daylight.sunrise?"dawn":time>=daylight.sunrise&&time<daylight.sunset?"day":time>=daylight.sunset&&time<daylight.sunset+1?"dusk":"night";
 const light=phaseLight(phase);
 const weatherEffects=indoor?[]:[...(effects[climate.weatherState??""]??[])];
 return {phase,light,effects:weatherEffects};
}
export type VisionSystem="PF2E"|"DND5E"|"GENERIC";
export type VisionSense="normal"|"lowLight"|"darkvision"|"greaterDarkvision";
export type VisionInput={system:VisionSystem;sense:VisionSense;light:LightLevel;distance:number;range:number;blocked:boolean;blinded:boolean;magicalDarkness:boolean};
export type VisionResult={visibility:"clear"|"concealed"|"obscured"|"blocked";render:"color"|"grey"|"uncolored"};
const invisible:VisionResult={visibility:"blocked",render:"uncolored"};
export function evaluateVision(input:VisionInput):VisionResult{
 const {system,sense,light,distance,range,blocked,blinded,magicalDarkness}=input;
 if(blocked||blinded||!Number.isFinite(distance)||distance<0)return invisible;
 // Magical darkness varies by spell/effect. This is the basic case of darkness
 // that blocks ordinary darkvision; exceptions are handled by the GM.
 if(magicalDarkness)return system==="PF2E"&&sense==="greaterDarkvision"?{visibility:"clear",render:"grey"}:invisible;
 if(light==="bright")return {visibility:"clear",render:"color"};
 if(system==="PF2E"){
  if(sense==="darkvision"||sense==="greaterDarkvision")return {visibility:"clear",render:light==="dark"?"grey":"color"};
  if(light==="dark")return invisible;
  return {visibility:sense==="lowLight"?"clear":"concealed",render:"color"};
 }
 if(system==="DND5E"){
  const within=sense==="darkvision"&&Number.isFinite(range)&&range>=0&&distance<=range;
  if(light==="dark")return within?{visibility:"obscured",render:"grey"}:invisible;
  return {visibility:within?"clear":"obscured",render:"color"};
 }
 return light==="dark"?invisible:{visibility:"clear",render:"color"};
}
