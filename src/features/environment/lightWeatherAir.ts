import {lightFxAirflow,activeLightEffects} from "./lightFxModel.ts";
import type {ResolvedLight,LightPoint} from "./lightModel.ts";
import {containsZone,type ZoneScene} from "./zoneModel.ts";
import {zoneWeatherProfile} from "./zoneWeatherModel.ts";
import {weatherFrame} from "./weatherRenderFrame.ts";
import type {WeatherScene} from "./weatherSceneModel.ts";
const zero=()=>({x:0,y:0});
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
// Scene wind is in km/h; the shader consumes a bounded artistic drift.
// When no physical wind value is stored, only the explicitly active
// visual wind layer contributes, using its configured visual strength.
export function weatherAirVector(weather:WeatherScene):LightPoint{
 const layer=weatherFrame(weather).find(l=>l.kind==="wind");
 const direction=layer?.angle??weather.direction??90;
 const magnitude=weather.wind!==undefined?clamp(weather.wind/100):layer?clamp(layer.intensity/100*(layer.speed??1)/1.5):0;
 if(!Number.isFinite(direction)||!Number.isFinite(magnitude))return zero();
 const a=direction*Math.PI/180;
 return {x:Math.sin(a)*magnitude,y:-Math.cos(a)*magnitude};
}
// Last explicit local weather zone wins, matching the weather renderer's
// partition priority. Anchor sampling deliberately avoids per-pixel zone
// physics. No changes to the light's saved settings or rule geometry.
export function lightWeatherAir(l:ResolvedLight,weather:WeatherScene|null,zones:ZoneScene):ResolvedLight{
 if(!activeLightEffects(l).some(f=>f.followWeather&&lightFxAirflow(f.kind)))return l;
 if(!weather)return {...l,weatherAir:zero()};
 for(let i=zones.zones.length-1;i>=0;i--){const zone=zones.zones[i];if(zone.enabled&&zone.weather!=="inherit"&&containsZone(zone,l.position))return {...l,weatherAir:weatherAirVector(zoneWeatherProfile(zone))};}
 return {...l,weatherAir:weatherAirVector(weather)};
}
export function lightWeatherKey(weather:WeatherScene,zones:ZoneScene){
 return JSON.stringify([weatherAirVector(weather),zones.zones.filter(z=>z.enabled&&z.weather!=="inherit").map(z=>[z.shape,z.operations??[],weatherAirVector(zoneWeatherProfile(z))])]);
}
