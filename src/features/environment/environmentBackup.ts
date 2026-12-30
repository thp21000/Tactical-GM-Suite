import {ARCHITECTURE_KEY,parseArchitecture,encodeArchitecture} from "./architectureModel.ts";
import {EVENT_SCHEDULE_KEY,parseEventSchedule} from "./eventScheduleModel.ts";
import {PAUSE_KEY,parsePause} from "./environmentSafetyModel.ts";
import {equalCanonical,parseAmbienceLibrary,ambienceLibraryKey} from "./ambienceModel.ts";
import {WEATHER_SCENE_KEY,parseWeather} from "./weatherSceneModel.ts";
import {SOLAR_SCENE_KEY,parseSolar} from "./solarModel.ts";
import {ZONE_SCENE_KEY,parseZones} from "./zoneModel.ts";
import {LIGHT_SCENE_KEY,parseLights,parseLightRecord} from "./lightModel.ts";
import {isCompactLightRecord} from "./lightSceneCodec.ts";
import {VISION_AMBIENT_KEY,parseAmbient,parseVision,visionProfileKey} from "./visionProfileModel.ts";
import {FOG_COMPAT_KEY,parseFogCompatibility} from "./fogCompatibilityModel.ts";
import {CONTEXT_CONFIG_KEY,parseContextConfig} from "./contextAmbienceModel.ts";
export {ambienceLibraryKey,parseAmbienceLibrary};
export function validateEnvironmentScene(scene:Record<string,unknown>,tokenIds:readonly string[],shapeIds:readonly string[]=[],mapIds:readonly string[]=[]){
 for(const [key,parse] of [[ARCHITECTURE_KEY,parseArchitecture],[EVENT_SCHEDULE_KEY,parseEventSchedule],[PAUSE_KEY,parsePause],[CONTEXT_CONFIG_KEY,parseContextConfig],[WEATHER_SCENE_KEY,parseWeather],[SOLAR_SCENE_KEY,parseSolar],[ZONE_SCENE_KEY,parseZones],[LIGHT_SCENE_KEY,parseLights],[VISION_AMBIENT_KEY,parseAmbient],[FOG_COMPAT_KEY,parseFogCompatibility]] as const){
  const value=scene[key];if(value==null)continue;
  if(key===ARCHITECTURE_KEY){const state=parseArchitecture(value);if(!state||!equalCanonical(value,state)&&!equalCanonical(value,encodeArchitecture(state)))throw Error("invalid");continue;}
  if(key===LIGHT_SCENE_KEY&&isCompactLightRecord(value)){if(!parseLightRecord(value))throw Error("invalid");continue;}
  if(!equalCanonical(value,parse(value)))throw Error("invalid");
 }
 if(scene[ZONE_SCENE_KEY]!=null&&parseZones(scene[ZONE_SCENE_KEY]).zones.some(z=>z.mapAnchor&&!mapIds.includes(z.mapAnchor.pose.id)))throw Error("sceneMismatch");
 if(scene[LIGHT_SCENE_KEY]!=null&&parseLights(scene[LIGHT_SCENE_KEY]).lights.some(l=>l.anchor.kind==="token"&&!tokenIds.includes(l.anchor.itemId)||l.anchor.kind==="shape"&&!shapeIds.includes(l.anchor.itemId)))throw Error("sceneMismatch");
}
export function validateEnvironmentToken(metadata:Record<string,unknown>){
 for(const system of ["PF2E","DND5E","GENERIC"] as const){
  const key=visionProfileKey(system),raw=metadata[key];if(raw!=null){const value=parseVision(raw,system);if(!value||!equalCanonical(raw,value))throw Error("invalid");}
 }
}
