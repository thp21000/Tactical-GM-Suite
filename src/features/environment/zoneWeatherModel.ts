import {parseWeather,emptyWeather,type WeatherScene} from "./weatherSceneModel.ts";
import {weatherFrame,type WeatherLayer} from "./weatherRenderFrame.ts";
import type {EnvironmentZone} from "./zoneModel.ts";
export const MAX_LOCAL_WEATHER_GROUPS=8;
const canonical=(x:unknown):unknown=>Array.isArray(x)?x.map(canonical):x&&typeof x==="object"?Object.fromEntries(Object.entries(x).filter(([,v])=>v!==undefined).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>[k,canonical(v)])):x;
export const weatherGroupKey=(layer:WeatherLayer)=>JSON.stringify(canonical(layer));
export function parseZoneWeatherProfile(x:unknown):WeatherScene|null{
 const parsed=parseWeather(x);
 return !parsed.auto&&JSON.stringify(canonical(parsed))===JSON.stringify(canonical(x))?parsed:null;
}
export function zoneWeatherProfile(z:EnvironmentZone):WeatherScene{
 if(z.weather==="custom")return z.weatherProfile??emptyWeather();
 return {...emptyWeather(),kinds:z.weather==="rain"||z.weather==="snow"||z.weather==="fog"?[z.weather]:[],intensity:55};
}
export function localWeatherGroups(zones:readonly EnvironmentZone[]){
 const groups=new Map<string,{key:string;layer:WeatherLayer;indices:number[]}>();
 const explicit=zones.filter(z=>z.enabled&&z.weather!=="inherit");
 explicit.forEach((zone,index)=>{
  for(const layer of weatherFrame(zoneWeatherProfile(zone))){
   const key=weatherGroupKey(layer),old=groups.get(key);
   if(old)old.indices.push(index);else groups.set(key,{key,layer,indices:[index]});
  }
 });
 return [...groups.values()];
}
