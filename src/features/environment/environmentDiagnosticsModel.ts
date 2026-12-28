import {fogViewportAllowed,type FogRenderSelection} from "./nativeFogRenderIsolation.ts";
import {isLightDaytime,lightOperatingState} from "./lightDayPolicy.ts";
import {visionLightingPolicy} from "./visionLightingPolicy.ts";
import {jsonBytes} from "../../core/storage/roomBudget.ts";
import {SCENE_ADVISORY_BYTES,sceneMetadataEntries} from "./sceneMetadataModel.ts";
import {parseZones,ZONE_SCENE_KEY,zoneCost,MAX_ZONES,MAX_SCENE_SEGMENTS,ZONE_BYTES} from "./zoneModel.ts";
import {parseLights,LIGHT_SCENE_KEY,MAX_LIGHTS,LIGHT_BYTES} from "./lightModel.ts";
import {effectiveEnvironment} from "./contextAmbienceModel.ts";
import {weatherFrame} from "./weatherRenderFrame.ts";
import {localWeatherGroups,MAX_LOCAL_WEATHER_GROUPS} from "./zoneWeatherModel.ts";
import {MAX_EFFECTS,type WeatherQuality} from "./weatherSceneModel.ts";
import {FX_EVENT_KEY,parseEvent,eventReserved,eventPlayback} from "./environmentFxModel.ts";
import {renderEnvironment} from "./environmentRenderInputs.ts";
import {isPaused,renderPolicy} from "./environmentSafetyModel.ts";
import {EVENT_SCHEDULE_KEY,parseEventSchedule,MAX_EVENT_SCHEDULES} from "./eventScheduleModel.ts";
import {ENVIRONMENT_PREFIX,RENDER_TAGS,ownsRenderItem,type LocalRenderItem} from "./environmentRenderOwnership.ts";
import {unreadableEnvironmentRecords} from "./environmentSceneIntegrity.ts";
export {ENVIRONMENT_PREFIX,RENDER_TAGS};
export type {RenderTag,LocalRenderItem} from "./environmentRenderOwnership.ts";
export function localRenderCounts(items:readonly LocalRenderItem[]|null){
 if(items===null)return null;
 const counts={localWeather:0,localSolar:0,localFx:0};
 for(const item of items)for(const tag of RENDER_TAGS)if(ownsRenderItem(item,tag))counts[tag]++;
 return counts;
}
// A snapshot can catch stale/duplicate effects but cannot certify GPU execution.
export function renderAnomalies(items:readonly LocalRenderItem[]|null,policy:ReturnType<typeof renderPolicy>,weatherExpected:number){
 if(items===null)return null;
 const counts=localRenderCounts(items)!;
 const weatherKeys=new Set<string>();let duplicateWeather=0;
 for(const item of items)if(ownsRenderItem(item,"localWeather")){
  const key=String(item.metadata[ENVIRONMENT_PREFIX+"localWeather"]);
  if(weatherKeys.has(key))duplicateWeather++;else weatherKeys.add(key);
 }
 const duplicates=RENDER_TAGS.filter(tag=>tag==="localWeather"?duplicateWeather>0:counts[tag]>1);
 const residual=RENDER_TAGS.filter(tag=>counts[tag]>0&&(tag==="localWeather"?policy.weather==="off":tag==="localSolar"?!policy.solar:policy.fx==="off"));
 const expected=policy.weather==="off"?0:weatherExpected;
 return {duplicates,residual,weatherExpected:expected,weatherObserved:counts.localWeather,weatherMismatch:counts.localWeather!==expected};
}
export function environmentDiagnostics(meta:Record<string,unknown>,items:readonly LocalRenderItem[]|null,quality:WeatherQuality,reduced:boolean,enabled:boolean,now:number,visionEnabled=enabled,selection?:FogRenderSelection){
 const own=Object.fromEntries(Object.entries(meta).filter(([k,v])=>k.startsWith(ENVIRONMENT_PREFIX)&&v!==undefined));
 const zones=parseZones(meta[ZONE_SCENE_KEY]),lights=parseLights(meta[LIGHT_SCENE_KEY]);
 const effective=effectiveEnvironment(meta,now),paused=isPaused(meta),policy={...renderPolicy(enabled?quality:"off",paused,reduced),solar:visionLightingPolicy(enabled,visionEnabled,quality,paused).requested};
 if(selection){if(!fogViewportAllowed(meta,"weather",selection))policy.weather="off";if(!fogViewportAllowed(meta,"fx",selection))policy.fx="off";if(!fogViewportAllowed(meta,"solar",selection))policy.solar=false;}
 const total=jsonBytes(meta),environment=Object.keys(own).length?jsonBytes(own):0,entries=sceneMetadataEntries(meta);
 const schedule=parseEventSchedule(meta[EVENT_SCHEDULE_KEY]);
 const event=parseEvent(meta[FX_EVENT_KEY]);
 const render=renderEnvironment(meta,now),local=localRenderCounts(items),active=eventPlayback(event,now);
 const wanted={localWeather:policy.weather!=="off"&&(render.frame.length>0||localWeatherGroups(zones.zones).length>0),
  localSolar:policy.solar&&(enabled&&(render.grade!==null||!!render.colorGrade||zones.zones.some(z=>z.enabled&&(z.light!=="inherit"||!!z.colorGrade)))||visionEnabled&&lights.lights.some(l=>lightOperatingState(l,isLightDaytime(meta,now))==="on")),
  localFx:policy.fx!=="off"&&(zones.zones.some(z=>z.enabled&&z.fx&&z.fx.intensity>0&&(z.fx.fluid!=="none"||z.fx.filter!=="none"||!!z.fx.atmosphere))||!reduced&&active.active&&(!event?.zoneId||zones.zones.some(z=>z.id===event.zoneId&&z.enabled)))};
 const fluidZones=zones.zones.filter(z=>z.enabled&&z.fx&&z.fx.intensity>0&&z.fx.fluid!=="none").length;
 const fxItems=items?.filter(i=>ownsRenderItem(i,"localFx"))??null;
 const fxDiagnostic={fluidZones,expected:wanted.localFx,observed:fxItems?.length??null};
 const missing=local?RENDER_TAGS.filter(tag=>wanted[tag]&&local[tag]===0):[];
 const anomalies=renderAnomalies(items,policy,render.frame.length+localWeatherGroups(zones.zones).length);
 return {fxDiagnostic,invalid:unreadableEnvironmentRecords(meta).map(key=>key.slice(ENVIRONMENT_PREFIX.length)),total,environment,entries,limit:SCENE_ADVISORY_BYTES,nearLimit:total>=SCENE_ADVISORY_BYTES*.8,wanted,missing,anomalies,
  zones:zones.zones.length,enabledZones:zones.zones.filter(z=>z.enabled).length,maxZones:MAX_ZONES,segments:zones.zones.reduce((n,z)=>n+zoneCost(z),0),maxSegments:MAX_SCENE_SEGMENTS,
  zoneBytes:jsonBytes(meta[ZONE_SCENE_KEY]),maxZoneBytes:ZONE_BYTES,
  lights:lights.lights.length,enabledLights:lights.lights.filter(l=>l.enabled).length,maxLights:MAX_LIGHTS,lightBytes:jsonBytes(meta[LIGHT_SCENE_KEY]),maxLightBytes:LIGHT_BYTES,
  weather:weatherFrame(effective.weather).length,localWeather:localWeatherGroups(zones.zones).length,maxWeather:MAX_EFFECTS,maxLocalWeather:MAX_LOCAL_WEATHER_GROUPS,
  schedules:schedule?.entries.length??0,maxSchedules:MAX_EVENT_SCHEDULES,eventReserved:eventReserved(event,now),paused,enabled,quality,reduced,policy,local};
}
export type EnvironmentDiagnostic=ReturnType<typeof environmentDiagnostics>;
