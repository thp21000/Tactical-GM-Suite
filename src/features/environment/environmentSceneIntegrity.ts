import {ARCHITECTURE_KEY,parseArchitecture,encodeArchitecture} from "./architectureModel.ts";
import {ACTIVE_AMBIENCE_KEY,readableActiveAmbience} from "./ambienceActiveModel.ts";
import {equalCanonical} from "./ambienceModel.ts";
import {WEATHER_SCENE_KEY,emptyWeather,parseWeather,parseWeatherRecord} from "./weatherSceneModel.ts";
import {SOLAR_SCENE_KEY,emptySolar,parseSolar} from "./solarModel.ts";
import {ZONE_SCENE_KEY,emptyZones,parseZones} from "./zoneModel.ts";
import {LIGHT_SCENE_KEY,emptyLights,parseLights,parseLightRecord} from "./lightModel.ts";
import {FOG_COMPAT_KEY} from "./fogCompatibilityModel.ts";
import {EVENT_SCHEDULE_KEY,parseEventSchedule} from "./eventScheduleModel.ts";
// Rendering falls back to defaults. Ordinary writes must not erase a record
// merely because that fallback is what an editor currently displays.
const records=[
 [WEATHER_SCENE_KEY,parseWeather,emptyWeather],
 [SOLAR_SCENE_KEY,parseSolar,emptySolar],
 [ZONE_SCENE_KEY,parseZones,emptyZones],
 [LIGHT_SCENE_KEY,parseLights,emptyLights]
] as const;
export function readableEnvironmentRecord(key:string,raw:unknown):boolean{
 if(key===ARCHITECTURE_KEY){if(raw==null)return true;const parsed=parseArchitecture(raw);return !!parsed&&(equalCanonical(raw,parsed)||equalCanonical(raw,encodeArchitecture(parsed)));}
 if(key===ACTIVE_AMBIENCE_KEY)return readableActiveAmbience(raw);
 if(raw==null)return true;
 if(key===WEATHER_SCENE_KEY)return parseWeatherRecord(raw)!==null;
 if(key===LIGHT_SCENE_KEY)return parseLightRecord(raw)!==null;
 const entry=records.find(e=>e[0]===key);
 if(!entry)return true;
 const parsed=entry[1](raw),neutral=entry[2]();
 return !equalCanonical(parsed,neutral)||equalCanonical(raw,neutral);
}
export function unreadableEnvironmentRecords(meta:Record<string,unknown>){
 return [...[ARCHITECTURE_KEY,...records.map(e=>e[0])].filter(key=>!readableEnvironmentRecord(key,meta[key])),
 ...(meta[FOG_COMPAT_KEY]!=null&&meta[FOG_COMPAT_KEY]!=="auto"&&meta[FOG_COMPAT_KEY]!=="external"?[FOG_COMPAT_KEY]:[]),
 ...(meta[EVENT_SCHEDULE_KEY]!=null&&!parseEventSchedule(meta[EVENT_SCHEDULE_KEY])?[EVENT_SCHEDULE_KEY]:[])];
}
