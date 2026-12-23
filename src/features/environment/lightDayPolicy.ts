import {effectiveEnvironment} from "./contextAmbienceModel.ts";
import {deriveSolar} from "./solarModel.ts";
import type {LightScene,LightSource} from "./lightModel.ts";
// Daylight is a time-of-day condition, not a visual intensity or weather
// threshold. Dusk, dawn, night and indoor scenes permit automatic lights.
// Without a solar cycle, explicit bright ambient is the daylight fallback.
// Unknown time does not silently turn off a manually enabled light.
export function isLightDaytime(meta:Record<string,unknown>,now=Date.now()):boolean{
 const env=effectiveEnvironment(meta,now),solar=env.solar;
 if(solar.mode!=="off"){
  if(solar.indoor)return false;
  const grade=solar.mode==="manual"?deriveSolar(solar):solar.grade;
  if(grade)return grade.phase==="day";
 }
 return env.ambient==="bright";
}
export function lightScheduled(light:LightSource,daytime:boolean){
 return !daytime||light.day===true;
}
export function scheduledLights(scene:LightScene,daytime:boolean):LightScene{
 return daytime?{...scene,lights:scene.lights.filter(l=>lightScheduled(l,daytime))}:scene;
}
export function lightOperatingState(light:LightSource,daytime:boolean):"off"|"standby"|"on"{
 return !light.enabled||light.intensity<=0?"off":lightScheduled(light,daytime)?"on":"standby";
}
