import {jsonBytes,ROOM_LIMIT_BYTES,SUITE_PREFIX} from "../../core/storage/roomBudget.ts";
import {parseZones,ZONE_SCENE_KEY,zoneCost,MAX_ZONES,MAX_SCENE_SEGMENTS,ZONE_BYTES} from "./zoneModel.ts";
import {parseLights,LIGHT_SCENE_KEY,MAX_LIGHTS,LIGHT_BYTES} from "./lightModel.ts";
import {effectiveEnvironment} from "./contextAmbienceModel.ts";
import {weatherFrame} from "./weatherRenderFrame.ts";
import {localWeatherGroups,MAX_LOCAL_WEATHER_GROUPS} from "./zoneWeatherModel.ts";
import {MAX_EFFECTS,type WeatherQuality} from "./weatherSceneModel.ts";
import {FX_EVENT_KEY,parseEvent,eventReserved} from "./environmentFxModel.ts";
import {isPaused,renderPolicy} from "./environmentSafetyModel.ts";
import {EVENT_SCHEDULE_KEY,parseEventSchedule,MAX_EVENT_SCHEDULES} from "./eventScheduleModel.ts";
export const ENVIRONMENT_PREFIX=SUITE_PREFIX+"environment/";
export const RENDER_TAGS=["localWeather","localSolar","localFx"] as const;
export type RenderTag=typeof RENDER_TAGS[number];
export type LocalRenderItem={metadata:Record<string,unknown>};
export function localRenderCounts(items:readonly LocalRenderItem[]|null){
 if(items===null)return null;
 const counts={localWeather:0,localSolar:0,localFx:0};
 for(const item of items)for(const tag of RENDER_TAGS)if(item.metadata[ENVIRONMENT_PREFIX+tag]!==undefined)counts[tag]++;
 return counts;
}
export function environmentDiagnostics(meta:Record<string,unknown>,items:readonly LocalRenderItem[]|null,quality:WeatherQuality,reduced:boolean,enabled:boolean,now:number){
 const own=Object.fromEntries(Object.entries(meta).filter(([k,v])=>k.startsWith(ENVIRONMENT_PREFIX)&&v!==undefined));
 const zones=parseZones(meta[ZONE_SCENE_KEY]),lights=parseLights(meta[LIGHT_SCENE_KEY]);
 const effective=effectiveEnvironment(meta,now),paused=isPaused(meta),policy=renderPolicy(enabled?quality:"off",paused,reduced);
 const total=jsonBytes(meta),environment=Object.keys(own).length?jsonBytes(own):0;
 const schedule=parseEventSchedule(meta[EVENT_SCHEDULE_KEY]);
 const event=parseEvent(meta[FX_EVENT_KEY]);
 return {total,environment,limit:ROOM_LIMIT_BYTES,nearLimit:total>=ROOM_LIMIT_BYTES*.8,
  zones:zones.zones.length,enabledZones:zones.zones.filter(z=>z.enabled).length,maxZones:MAX_ZONES,segments:zones.zones.reduce((n,z)=>n+zoneCost(z),0),maxSegments:MAX_SCENE_SEGMENTS,
  zoneBytes:jsonBytes(meta[ZONE_SCENE_KEY]),maxZoneBytes:ZONE_BYTES,
  lights:lights.lights.length,enabledLights:lights.lights.filter(l=>l.enabled).length,maxLights:MAX_LIGHTS,lightBytes:jsonBytes(meta[LIGHT_SCENE_KEY]),maxLightBytes:LIGHT_BYTES,
  weather:weatherFrame(effective.weather).length,localWeather:localWeatherGroups(zones.zones).length,maxWeather:MAX_EFFECTS,maxLocalWeather:MAX_LOCAL_WEATHER_GROUPS,
  schedules:schedule?.entries.length??0,maxSchedules:MAX_EVENT_SCHEDULES,eventReserved:eventReserved(event,now),paused,enabled,quality,reduced,policy,local:localRenderCounts(items)};
}
export type EnvironmentDiagnostic=ReturnType<typeof environmentDiagnostics>;
