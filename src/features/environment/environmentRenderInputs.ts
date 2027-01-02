import {wallSlots} from "./lightWallUniforms.ts";
import {fxCollisionSlots} from "./lightFxCollisionModel.ts";
import {activeLightEffects} from "./lightFxModel.ts";
import {lightWeatherKey} from "./lightWeatherAir.ts";
import {heatWeatherKey} from "./heatWeatherModel.ts";
import type {ZoneScene} from "./zoneModel.ts";
import type {ResolvedLight} from "./lightModel.ts";
import type {SolarGrade} from "./solarModel.ts";
import type {WeatherRenderFrame} from "./weatherRenderFrame.ts";
import {effectiveEnvironment} from "./contextAmbienceModel.ts";
import {ZONE_SCENE_KEY,parseZones} from "./zoneModel.ts";
import {weatherFrame} from "./weatherRenderFrame.ts";
import {zoneColorKey} from "./zoneColorGrade.ts";
import {deriveSolar} from "./solarModel.ts";
export const weatherMaskGeometryKey=(zones:ZoneScene)=>JSON.stringify(zones.zones.filter(z=>z.enabled&&z.weather!=="inherit").map(z=>[z.shape,z.operations??[],z.feather]));
export const weatherZoneKey=(zones:ZoneScene)=>JSON.stringify(zones.zones.filter(z=>z.enabled&&z.weather!=="inherit").map(z=>[z.shape,z.operations??[],z.feather,z.weather,z.weatherProfile]));
export const solarZoneKey=(zones:ZoneScene)=>JSON.stringify(zones.zones.filter(z=>z.enabled&&z.light!=="inherit").map(z=>[z.shape,z.operations??[],z.feather,z.light]));
export const fxZoneKey=(zones:ZoneScene)=>JSON.stringify(zones.zones.filter(z=>z.enabled&&z.fx&&z.fx.intensity>0&&(z.fx.fluid!=="none"||z.fx.filter!=="none"||!!z.fx.atmosphere)).map(z=>[z.shape,z.operations??[],z.feather,z.fx]));
export const gradeKey=(grade:SolarGrade|null)=>JSON.stringify(grade&&[grade.brightness,grade.tint,grade.saturation]);
export const weatherFrameKey=(frame:WeatherRenderFrame)=>JSON.stringify(frame);
export const lightGeometryKey=(lights:ResolvedLight[])=>JSON.stringify(lights.map((l,i)=>[wallSlots(l)?["uniform",wallSlots(l),fxCollisionSlots(lights)[i]]:l.segments,!!l.hardWallOnly,!!l.compactHardWalls,l.clipZone?[l.clipZone.shape,l.clipZone.operations??[],l.clipZone.feather]:null,l.emitter?.points??null,activeLightEffects(l).map(f=>f.kind),l.lineHalfLength!==undefined,l.projection==="searchBeam"?"search":l.projection==="rotatingBeam"?"rotate":l.projection==="windowBeam"?"window":l.projection==="hearth"?"hearth":l.projection==="wall"&&l.lineHalfLength!==undefined?"wallWidth":null]));
export function renderEnvironment(meta:Record<string,unknown>,now=Date.now()){
 const {weather,solar}=effectiveEnvironment(meta,now);
 const zones=parseZones(meta[ZONE_SCENE_KEY]);
 const frame=weatherFrame(weather);
 const grade=solar.mode==="off"?null:solar.mode==="manual"?deriveSolar(solar):solar.grade??null;
 return {zones,frame,weather,lightAirKey:lightWeatherKey(weather,zones),grade,colorGrade:solar.colorGrade,weatherKey:JSON.stringify([frame,weatherZoneKey(zones)]),solarKey:JSON.stringify([gradeKey(grade),grade?.phase??null,solar.colorGrade??null,solarZoneKey(zones),zoneColorKey(zones),heatWeatherKey(frame,zones)])};
}
