import {emptyWeather,parseWeatherRecord,type WeatherScene,type WeatherKind,MAX_EFFECTS} from "./weatherSceneModel.ts";
import {keepOverrides,type EffectSettings} from "./weatherEffectSettings.ts";
import {zoneWeatherProfile} from "./zoneWeatherModel.ts";
import {parseZones,type ZoneScene} from "./zoneModel.ts";
import {canonical} from "./ambienceModel.ts";
export function scopeWeather(global:WeatherScene,zones:ZoneScene,id:string){
 if(!id)return global;
 const zone=zones.zones.find(z=>z.id===id);
 return zone?zoneWeatherProfile(zone):null;
}
export function scopeWeatherSignature(global:WeatherScene,zones:ZoneScene,id:string){
 if(!id)return JSON.stringify(canonical(global));
 const z=zones.zones.find(z=>z.id===id);
 return z?JSON.stringify(canonical([z.weather,z.weatherProfile??null])):null;
}
export function toggleWeatherEffect(old:WeatherScene,kind:WeatherKind):WeatherScene{
 const kinds=old.kinds.includes(kind)?old.kinds.filter(x=>x!==kind):old.kinds.length<MAX_EFFECTS?[...old.kinds,kind]:old.kinds;
 return {...old,kinds,levels:old.levels?Object.fromEntries(Object.entries(old.levels).filter(([k])=>kinds.includes(k as WeatherKind))):undefined,effects:keepOverrides(old.effects,kinds)};
}
export function patchWeatherEffect(old:WeatherScene,kind:WeatherKind,settings:EffectSettings):WeatherScene{
 if(!old.kinds.includes(kind))return old;
 const effects={...old.effects};if(Object.keys(settings).length)effects[kind]=settings;else delete effects[kind];
 return {...old,effects:Object.keys(effects).length?effects:undefined};
}
export function setScopedZoneWeather(zones:ZoneScene,id:string,expected:string|null,weather:WeatherScene|null):ZoneScene|null{
 if(!id||!zones.zones.some(z=>z.id===id)||scopeWeatherSignature(emptyWeather(),zones,id)!==expected)return null;
 if(weather?.auto)return null;
 const profile=weather?parseWeatherRecord(weather):null;
 if(weather&&!profile)return null;
 const next:ZoneScene={...zones,zones:zones.zones.map(z=>z.id!==id?z:{...z,weather:profile?"custom":"inherit",weatherProfile:profile??undefined})};
 const parsed=parseZones(next);
 return parsed.zones.length===next.zones.length?parsed:null;
}
