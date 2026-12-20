import {parseEffectOverrides,type EffectSettings,type WeatherStyle} from "./weatherEffectSettings.ts";
export const WEATHER_SCENE_KEY="fr.quentin.tactical-gm-suite/environment/weather";
export const LOCAL_WEATHER_KEY="fr.quentin.tactical-gm-suite/environment/weatherQuality";
export const WEATHER_KINDS=["rain","snow","hail","fog","sand","wind","embers","leaves","fireflies","clouds","sunrays","stars","bubbles","heat","lightning"] as const;
export type WeatherKind=typeof WEATHER_KINDS[number];
export type WeatherQuality="off"|"low"|"medium"|"high";
export type WeatherScene={v:1;kinds:WeatherKind[];intensity:number;auto?:{owner:string};levels?:Partial<Record<WeatherKind,number>>;wind?:number;direction?:number;effects?:Partial<Record<WeatherKind,EffectSettings>>;style?:WeatherStyle};
export const MAX_EFFECTS=6;
export const emptyWeather=():WeatherScene=>({v:1,kinds:[],intensity:50});
const boundedInt=(value:unknown,min:number,max:number):value is number=>typeof value==="number"&&Number.isInteger(value)&&value>=min&&value<=max;
export function parseWeatherRecord(value:unknown):WeatherScene|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const x=value as Record<string,unknown>;
 if(x.v!==1||!Array.isArray(x.kinds)||x.kinds.length>MAX_EFFECTS||!x.kinds.every(k=>typeof k==="string"&&(WEATHER_KINDS as readonly string[]).includes(k))||new Set(x.kinds).size!==x.kinds.length||!boundedInt(x.intensity,0,100))return null;
 const kinds=[...x.kinds] as WeatherKind[];
 const result:WeatherScene={v:1,kinds,intensity:x.intensity};
 if(x.auto!==undefined){
  if(!x.auto||typeof x.auto!=="object"||Array.isArray(x.auto))return null;
  const owner=(x.auto as Record<string,unknown>).owner;
  if(typeof owner!=="string"||!owner.trim()||owner.length>128)return null;
  result.auto={owner};
 }
 if(x.levels!==undefined){
  if(!x.levels||typeof x.levels!=="object"||Array.isArray(x.levels))return null;
  const levels=Object.entries(x.levels);
  if(levels.some(([k,v])=>!kinds.includes(k as WeatherKind)||!boundedInt(v,0,100)))return null;
  result.levels=Object.fromEntries(kinds.filter(k=>Object.prototype.hasOwnProperty.call(x.levels,k)).map(k=>[k,(x.levels as Record<string,number>)[k]]));
 }
 if(x.wind!==undefined){if(!boundedInt(x.wind,0,150))return null;result.wind=x.wind;}
 if(x.direction!==undefined){if(!boundedInt(x.direction,0,359))return null;result.direction=x.direction;}
 if(x.effects!==undefined){const effects=parseEffectOverrides(x.effects,kinds);if(!effects)return null;if(Object.keys(effects).length)result.effects=effects;}
 if(x.style!==undefined){if(x.style!=="realistic"&&x.style!=="cartoon")return null;result.style=x.style;}
 return result;
}
export function parseWeather(value:unknown):WeatherScene{return parseWeatherRecord(value)??emptyWeather();}
export function qualityOf(value:unknown):WeatherQuality{
 return value==="off"||value==="low"||value==="medium"||value==="high"?value:"medium";
}
export function calendarWeather(effects:readonly string[]):WeatherKind[]{
 return [...new Set(effects.map(x=>x==="ash"?"embers":x).filter((x):x is WeatherKind=>(WEATHER_KINDS as readonly string[]).includes(x)))].slice(0,MAX_EFFECTS);
}
export function manualWeather(state:WeatherScene):WeatherScene{
 // Preserve the last visible weather when leaving automatic mode.
 const {auto,...manual}=state;return parseWeather(manual);
}
