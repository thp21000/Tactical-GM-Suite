export const WEATHER_SCENE_KEY="fr.quentin.tactical-gm-suite/environment/weather";
export const LOCAL_WEATHER_KEY="fr.quentin.tactical-gm-suite/environment/weatherQuality";
export const WEATHER_KINDS=["rain","snow","hail","fog","sand","wind","embers","leaves","fireflies","clouds","sunrays","stars","bubbles"] as const;
export type WeatherKind=typeof WEATHER_KINDS[number];
export type WeatherQuality="off"|"low"|"medium"|"high";
export type WeatherScene={v:1;kinds:WeatherKind[];intensity:number};
export const MAX_EFFECTS=3;
export const emptyWeather=():WeatherScene=>({v:1,kinds:[],intensity:50});
export function parseWeather(value:unknown):WeatherScene{
 if(!value||typeof value!=="object"||Array.isArray(value))return emptyWeather();
 const x=value as Record<string,unknown>;
 if(x.v!==1||!Array.isArray(x.kinds)||x.kinds.length>MAX_EFFECTS||!x.kinds.every(k=>typeof k==="string"&&(WEATHER_KINDS as readonly string[]).includes(k))||new Set(x.kinds).size!==x.kinds.length||typeof x.intensity!=="number"||!Number.isInteger(x.intensity)||x.intensity<0||x.intensity>100)return emptyWeather();
 return {v:1,kinds:[...x.kinds] as WeatherKind[],intensity:x.intensity};
}
export function qualityOf(value:unknown):WeatherQuality{
 return value==="off"||value==="low"||value==="medium"||value==="high"?value:"medium";
}
export function calendarWeather(effects:readonly string[]):WeatherKind[]{
 return [...new Set(effects.map(x=>x==="ash"?"embers":x).filter((x):x is WeatherKind=>(WEATHER_KINDS as readonly string[]).includes(x)))].slice(0,MAX_EFFECTS);
}
