import {createSnapshotMemo} from "./environmentRenderQueue.ts";
import {parseZones,ZONE_SCENE_KEY,type ZoneScene} from "./zoneModel.ts";
import {parseEvent,FX_EVENT_KEY,type EnvironmentEvent} from "./environmentFxModel.ts";
import {effectiveEnvironment} from "./contextAmbienceModel.ts";
import {weatherDrivenZones} from "./fluidWeatherModel.ts";
import {fxZoneKey} from "./environmentRenderInputs.ts";

// Event envelope ticks reuse parsed geometry and fluid response. Effective
// weather is still evaluated at the current time, including context expiry.
export function createFxRenderProjection(){
 const baseMemo=createSnapshotMemo<{zones:ZoneScene;follows:boolean}>();
 const eventMemo=createSnapshotMemo<EnvironmentEvent|null>();
 const zoneMemo=createSnapshotMemo<{zones:ZoneScene;key:string}>();
 const clear=()=>{baseMemo.clear();eventMemo.clear();zoneMemo.clear();};
 return {clear,read(meta:Record<string,unknown>,now:number){
  const base=baseMemo.get([meta[ZONE_SCENE_KEY]],()=>{
   const zones=parseZones(meta[ZONE_SCENE_KEY]);return {zones,follows:zones.zones.some(z=>z.enabled&&z.fx?.weatherResponse)};
  });
  const event=eventMemo.get([meta[FX_EVENT_KEY]],()=>parseEvent(meta[FX_EVENT_KEY]));
  const weather=base.follows?effectiveEnvironment(meta,now).weather:null;
  const result=zoneMemo.get([base,weather===null?null:JSON.stringify(weather)],()=>{
   const zones=weather?weatherDrivenZones(base.zones,weather):base.zones;return {zones,key:fxZoneKey(zones)};
  });
  return {...result,event,follows:base.follows};
 }};
}
