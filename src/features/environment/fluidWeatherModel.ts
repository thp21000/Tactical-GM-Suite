import {supportsWeatherResponse,surfaceDefaults,type ZoneFx} from "./environmentFxModel.ts";
import {weatherFrame} from "./weatherRenderFrame.ts";
import {zoneWeatherProfile} from "./zoneWeatherModel.ts";
import type {WeatherScene} from "./weatherSceneModel.ts";
import type {ZoneScene} from "./zoneModel.ts";

const clamp=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,n));
const round=(n:number,hi:number)=>Math.round(clamp(n,0,hi));
export function fluidWeatherSignals(weather:WeatherScene){
 const layers=weatherFrame(weather);
 const windLayer=layers.find(l=>l.kind==="wind");
 const rain=layers.find(l=>l.kind==="rain")?.intensity??0;
 const hail=layers.find(l=>l.kind==="hail")?.intensity??0;
 // Calendar's projected wind is km/h (0–150); a manual wind effect
 // provides only a visual intensity. No inferred compass direction.
 const wind=clamp(weather.wind===undefined?(windLayer?.intensity??0)/100:weather.wind/150,0,1);
 return {wind,precipitation:clamp(Math.max(rain,hail)/100,0,1),direction:windLayer?.angle??weather.direction};
}
export function weatherDrivenFluid(fx:ZoneFx,weather:WeatherScene):ZoneFx{
 if(!fx.weatherResponse||!supportsWeatherResponse(fx.fluid))return fx;
 const {wind,precipitation,direction}=fluidWeatherSignals(weather),response=fx.weatherResponse/100;
 if(fx.fluid==="smoke"){
  // No precipitation inference, no liquid controls and no change to shared
  // intensity (which also weights filters and atmospheres).
  if(wind===0)return fx;
  const delta=direction===undefined?0:((direction-fx.direction+540)%360)-180;
  return {...fx,direction:((Math.round(fx.direction+delta*wind*response)%360)+360)%360,speed:round(fx.speed+response*wind*80,200)};
 }
 if(wind===0&&precipitation===0)return fx;
 const surface=fx.surface??surfaceDefaults(fx.fluid);
 // Artistic response, not hydrodynamics. Waterfall/river flow remains
 // primarily set by the GM; lake/ocean surface direction can follow wind.
 const influence=fx.fluid==="ocean"?1:fx.fluid==="pool"?.8:fx.fluid==="water"?.25:0;
 const delta=direction===undefined?0:((direction-fx.direction+540)%360)-180;
 const turn=wind*response*influence;
 return {...fx,
  direction:((Math.round(fx.direction+delta*turn)%360)+360)%360,
  speed:round(fx.speed+response*wind*(fx.fluid==="waterfall"?15:fx.fluid==="water"?30:60),200),
  surface:{scale:surface.scale,waves:round(surface.waves+response*(wind*40+precipitation*35),100),foam:round(surface.foam+response*(wind*35+precipitation*20),100)}
 };
}
export function weatherDrivenZones(zones:ZoneScene,sceneWeather:WeatherScene):ZoneScene{
 return {...zones,zones:zones.zones.map(z=>{
  if(!z.enabled||!z.fx?.weatherResponse||!supportsWeatherResponse(z.fx.fluid))return z;
  // Own explicit local weather overrides scene weather; a separate
  // overlapping zone is not a per-pixel weather map for this fluid.
  const weather=z.weather==="inherit"?sceneWeather:zoneWeatherProfile(z);
  const fx=weatherDrivenFluid(z.fx,weather);
  return fx===z.fx?z:{...z,fx};
 })};
}
