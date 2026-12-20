import {partition} from "./zoneMasks.ts";
import {localWeatherGroups} from "./zoneWeatherModel.ts";
import type {WeatherRenderFrame,WeatherLayer} from "./weatherRenderFrame.ts";
import type {WeatherQuality} from "./weatherSceneModel.ts";
import type {ZoneScene} from "./zoneModel.ts";

type HeatLayer={layer:WeatherLayer;indices:number[]|null};
const qualityFactor={low:.25,medium:.6,high:1};
function heatLayers(frame:WeatherRenderFrame,zones:ZoneScene):HeatLayer[]{
 if(!frame.some(l=>l.kind==="heat")&&!zones.zones.some(z=>z.enabled&&z.weather==="custom"&&z.weatherProfile?.kinds.includes("heat")))return [];
 return [...frame.filter(l=>l.kind==="heat").map(layer=>({layer,indices:null})),...localWeatherGroups(zones.zones).filter(g=>g.layer.kind==="heat").map(g=>({layer:g.layer,indices:g.indices}))].filter(({layer})=>layer.intensity>0&&layer.opacity>0&&(layer.settings?.opacity??100)>0);
}
const explicit=(zones:ZoneScene)=>zones.zones.filter(z=>z.enabled&&z.weather!=="inherit");
const geometry=(zones:ZoneScene)=>explicit(zones).map(z=>[z.shape,z.operations??[],z.feather]);
export function heatWeatherKey(frame:WeatherRenderFrame,zones:ZoneScene){
 const layers=heatLayers(frame,zones);return layers.length?JSON.stringify([layers,geometry(zones)]):"";
}
export const hasHeatWeather=(frame:WeatherRenderFrame,zones:ZoneScene)=>heatLayers(frame,zones).length>0;
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const helper=`
float heatHash(vec2 p) {
 vec3 q=fract(vec3(p.xyx)*0.1031);
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float heatNoise(vec2 p){
 vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.0-2.0*f);
 return mix(mix(heatHash(i),heatHash(i+vec2(1.0,0.0)),f.x),mix(heatHash(i+vec2(0.0,1.0)),heatHash(i+vec2(1.0,1.0)),f.x),f.y);
}
vec2 heatShift(vec2 p,vec4 ctrl,vec4 detail){
 float clock=mod(time,1000.0);
 float angle=radians(ctrl.x);vec2 axis=vec2(sin(angle),-cos(angle));vec2 side=vec2(-axis.y,axis.x);
 float waveSize=max(1.0,heatUnit*ctrl.w);
 float travel=clock*ctrl.y+detail.y*sin(clock*0.83);
 vec2 q=p/waveSize-axis*travel*0.45;
 q+=side*(heatNoise(q*0.35+clock*0.06)-0.5)*detail.x;
 vec2 wave=vec2(heatNoise(q*2.7),heatNoise(q*2.7+vec2(7.7,3.0)))-0.5;
 float patch=mix(1.0,heatNoise(q*0.23+vec2(2.0,5.0)),detail.z);
 return wave*min(heatUnit*0.08,12.0)*ctrl.z*patch;
}
`;
export type HeatPlan={key:string;declarations:string;functions:string;apply:string;uniforms:{name:string;value:number|{x:number;y:number;z:number;w:number}}[]};
export function planHeatWeather(frame:WeatherRenderFrame,zones:ZoneScene,quality:WeatherQuality,dpi:number,reduced=false,protectedMode=false):HeatPlan|null{
 if(quality==="off"||reduced||protectedMode)return null;
 const layers=heatLayers(frame,zones);if(!layers.length)return null;
 const {code,base,weights}=partition(explicit(zones),"heatZone");
 const masks=layers.map(({indices},i)=>"float heatMask"+i+"(vec2 p){return clamp("+(indices===null?base:weights.filter((_,index)=>indices.includes(index)).map(w=>"("+w+")").join(" + ")||"0.0")+",0.0,1.0);}");
 const uniforms:HeatPlan["uniforms"]=[{name:"heatUnit",value:Number.isFinite(dpi)&&dpi>0?dpi:150}];
 layers.forEach(({layer},i)=>{
  const settings=layer.settings;
  uniforms.push({name:"heatCtrl"+i,value:{x:layer.angle??0,y:layer.speed??1,z:clamp(layer.intensity/100*layer.opacity*(settings?.opacity??100)/100*qualityFactor[quality],0,1),w:(settings?.scale??100)/100}},{name:"heatDetail"+i,value:{x:(settings?.turbulence??20)/100,y:(settings?.gusts??20)/100,z:(settings?.patches??30)/100,w:0}});
 });
 const declarations="uniform float heatUnit;\n"+layers.map((_,i)=>"uniform vec4 heatCtrl"+i+"; uniform vec4 heatDetail"+i+";").join("\n");
 const apply="vec2 heatCoord=coord;\n"+layers.map((_,i)=>`{float m=heatMask${i}(coord); if(m>0.001){vec2 shift=heatShift(coord,heatCtrl${i},heatDetail${i});heatCoord+=shift*min(m,heatMask${i}(coord+shift));}}`).join("\n");
 return {key:JSON.stringify([geometry(zones),layers.map(l=>l.indices)]),declarations,functions:code+"\n"+masks.join("\n")+"\n"+helper,apply,uniforms};
}
