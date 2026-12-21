import {ARCHITECTURE_KEY,emptyArchitecture} from "./architectureModel.ts";
import {ACTIVE_AMBIENCE_KEY} from "./ambienceActiveModel.ts";
import {jsonBytes,SUITE_PREFIX} from "../../core/storage/roomBudget.ts";
import {WEATHER_SCENE_KEY,emptyWeather,parseWeatherRecord} from "./weatherSceneModel.ts";
import {ZONE_SCENE_KEY,emptyZones} from "./zoneModel.ts";
import {LIGHT_SCENE_KEY,emptyLights} from "./lightModel.ts";
import {SOLAR_SCENE_KEY,emptySolar} from "./solarModel.ts";
import {FX_EVENT_KEY} from "./environmentFxModel.ts";
import {CONTEXT_ACTIVE_KEY} from "./contextAmbienceModel.ts";
import {PAUSE_KEY} from "./environmentSafetyModel.ts";
import {equalCanonical} from "./ambienceModel.ts";
// Room has a documented 16 kB cap. Scene has no documented equivalent.
// The threshold below is informational, not a server-side limit.
export const SCENE_ADVISORY_BYTES=16000;
const prefix=SUITE_PREFIX+"environment/";
export function neutralSceneEntry(key:string,value:unknown){
 if(value==null)return false;
 if(key===WEATHER_SCENE_KEY)return parseWeatherRecord(value)!==null&&equalCanonical(value,emptyWeather());
 if(key===ARCHITECTURE_KEY)return equalCanonical(value,emptyArchitecture());
 if(key===ZONE_SCENE_KEY)return equalCanonical(value,emptyZones());
 if(key===LIGHT_SCENE_KEY)return equalCanonical(value,emptyLights());
 if(key===SOLAR_SCENE_KEY)return equalCanonical(value,emptySolar());
 if(key===FX_EVENT_KEY||key===CONTEXT_ACTIVE_KEY||key===ACTIVE_AMBIENCE_KEY)return equalCanonical(value,{v:1});
 if(key===PAUSE_KEY)return equalCanonical(value,{v:1,paused:false});
 return false;
}
export function sceneMetadataEntries(meta:Record<string,unknown>){
 return Object.entries(meta).filter(([,v])=>v!==undefined).map(([key,value])=>({
  key,bytes:jsonBytes({[key]:value})-2,
  owner:key.startsWith(prefix)?"environment" as const:key.startsWith(SUITE_PREFIX)?"suite" as const:"external" as const,
  removable:neutralSceneEntry(key,value)
 })).sort((a,b)=>b.bytes-a.bytes||a.key.localeCompare(b.key));
}
export function neutralSceneKeys(meta:Record<string,unknown>){return sceneMetadataEntries(meta).filter(x=>x.removable).map(x=>x.key);}
