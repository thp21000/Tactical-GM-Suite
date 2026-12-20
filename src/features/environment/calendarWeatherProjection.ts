import type {CalendarClimate} from "./environmentModel.ts";
import {deriveEnvironment} from "./environmentModel.ts";
import {calendarWeather,parseWeather,type WeatherScene,type WeatherKind} from "./weatherSceneModel.ts";
const compass=["N","NE","E","SE","S","SW","W","NW"];
const clamp=(v:number,min:number,max:number)=>Math.min(max,Math.max(min,v));
const finite=(value:unknown,fallback=0)=>typeof value==="number"&&Number.isFinite(value)?value:fallback;
const quantize=(value:number,min=0,max=100,step=5)=>clamp(Math.round(value/step)*step,min,max);
// Visual mapping, not mechanical weather rules. Calendar metrics use mm/h and km/h.
export function projectCalendarWeather(climate:CalendarClimate,owner:string):WeatherScene{
 const kinds=calendarWeather(deriveEnvironment(climate).effects);
 const wind=quantize(finite(climate.windSpeed),0,150);
 const rain=clamp(finite(climate.rain),0,100);
 const index=compass.indexOf(climate.windDirection??"");
 const direction=index<0?undefined:(index*45+180)%360;
 const levels:Partial<Record<WeatherKind,number>>={};
 for(const kind of kinds){
  const severe=climate.weatherState==="tempest"||climate.weatherState==="blizzard"||climate.weatherState==="sandstorm";
  let level=50;
  if(kind==="rain")level=clamp(20+rain*4,20,100);
  if(kind==="snow")level=climate.weatherState==="blizzard"?clamp(65+wind/2,65,100):clamp(30+rain*4,30,85);
  if(kind==="wind"||kind==="sand")level=clamp((severe?35:15)+wind*.8,15,100);
  if(kind==="clouds")level=climate.weatherState==="overcast"?85:45;
  if(kind==="fog")level=climate.weatherState==="seaFog"?75:60;
  if(kind==="embers")level=55;
  if(kind==="lightning")level=severe?85:55;
  levels[kind]=quantize(level);
 }
 const intensity=kinds.length?Math.max(...kinds.map(k=>levels[k]??0)):0;
 return parseWeather({v:1,kinds,intensity,auto:{owner},levels,wind,...(direction===undefined?{}:{direction})});
}
