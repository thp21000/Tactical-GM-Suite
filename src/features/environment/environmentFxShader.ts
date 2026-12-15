import {MASK_HELPERS,maskFunction} from "./vendor/tempest/render/mask.ts";
import type {ZoneScene} from "./zoneModel.ts";
import type {EnvironmentEvent,ZoneFx} from "./environmentFxModel.ts";
import type {WeatherQuality} from "./weatherSceneModel.ts";
const f=(n:number)=>{const v=n.toFixed(5);return v;};
const filterColors:Record<Exclude<ZoneFx["filter"],"none">,string>={frost:"vec3(0.5,0.78,1.0)",sepia:"vec3(0.66,0.44,0.24)",arcane:"vec3(0.55,0.22,0.8)",gloom:"vec3(0.0,0.0,0.0)",toxic:"vec3(0.38,0.64,0.18)"};
const eventColors:Record<EnvironmentEvent["kind"],string>={lightning:"vec3(0.84,0.89,1.0)",gust:"vec3(0.68,0.59,0.44)",magic:"vec3(0.55,0.33,0.92)",ash:"vec3(0.35,0.33,0.32)",mist:"vec3(0.68,0.78,0.8)"};
const fluidColors:Record<Exclude<ZoneFx["fluid"],"none">,[string,string]>={water:["vec3(0.07,0.3,0.43)","vec3(0.48,0.78,0.84)"],pool:["vec3(0.10,0.37,0.47)","vec3(0.55,0.83,0.87)"],waterfall:["vec3(0.15,0.38,0.52)","vec3(0.85,0.92,0.95)"],lava:["vec3(0.34,0.045,0.018)","vec3(1.0,0.53,0.12)"],smoke:["vec3(0.24,0.27,0.28)","vec3(0.68,0.72,0.72)"],heat:["vec3(0.72,0.38,0.12)","vec3(1.0,0.78,0.38)"]};
export function fxPlan(zones:ZoneScene,event:EnvironmentEvent|null,quality:WeatherQuality,reduced:boolean){
 const active=quality==="off"?[]:zones.zones.filter(z=>z.enabled&&z.fx&&z.fx.intensity>0&&(z.fx.fluid!=="none"||z.fx.filter!=="none"));
 const eventZone=event?.zoneId?zones.zones.find(z=>z.id===event.zoneId&&z.enabled):undefined;
 const visibleEvent=quality!=="off"&&!reduced&&event&&(!event.zoneId||eventZone)?event:null;
 if(!active.length&&!visibleEvent)return null;
 const masks=active.map((z,i)=>maskFunction("fxmask"+i,[z.shape],z.feather)).join("\n");
 const eventMask=visibleEvent?maskFunction("eventMask",eventZone?[eventZone.shape]:null,eventZone?.feather??0):"";
 const declarations=active.map((z,i)=>"uniform vec4 fx"+i+";").join("\n");
 const uniforms=active.map((z,i)=>{const fx=z.fx!,angle=fx.direction*Math.PI/180;return {name:"fx"+i,value:{x:fx.intensity/100,y:reduced?0:fx.speed/100,z:Math.sin(angle),w:-Math.cos(angle)}};});
 const maskReads=active.map((_,i)=>"float m"+i+" = fxmask"+i+"(coord);").join("\n");
 const weight=(i:number,kind:"fluid"|"filter")=>"m"+i+active.slice(i+1).map((z,j)=>z.fx![kind]!=="none"?" * (1.0-m"+(i+j+1)+")":"").join("");
 const fluidCode=active.map((z,i)=>{
  const kind=z.fx!.fluid;if(kind==="none")return "";
  const [a,b]=fluidColors[kind];
  const pattern=kind==="waterfall"?"clamp(0.35+0.65*n,0.0,1.0)":kind==="lava"?"smoothstep(0.35,0.8,n)":kind==="smoke"?"smoothstep(0.18,0.85,n)":kind==="heat"?"smoothstep(0.55,0.95,n)":"smoothstep(0.28,0.85,n)";
  const opacity=kind==="heat"?".14":kind==="smoke"?".42":kind==="lava"?".82":".55";
  const motion=kind==="pool"?"vec2(0.12,0.07)":kind==="waterfall"?"dir*2.0":"dir";
  return `{float w=${weight(i,"fluid")}*fx${i}.x;
  if(w>0.001){
   vec2 dir=fx${i}.zw; vec2 p=coord/max(unit,1.0);
   vec2 along=vec2(dot(p,dir),dot(p,vec2(-dir.y,dir.x)));
   p=${kind==="pool"?"p":"along"};
   p-=vec2(${kind==="pool"?"0.12,0.07":kind==="waterfall"?"2.0,0.0":"1.0,0.0"})*clock*fx${i}.y*0.5;
   float n=patternNoise(p${kind==="waterfall"?"*vec2(1.2,5.0)":kind==="smoke"?"*0.7":"*2.0"});
   float q=${pattern}; float a=w*${opacity}*${kind==="smoke"||kind==="heat"?"q":"(0.6+0.4*q)"};
   outColor+=vec4(mix(${a},${b},q)*a,a);
  }}`;
 }).join("\n");
 const filterCode=active.map((z,i)=>z.fx!.filter==="none"?"":`{float a=${weight(i,"filter")}*fx${i}.x*0.30; vec4 c=vec4(${filterColors[z.fx!.filter]}*a,a); outColor=c+outColor*(1.0-a);}`).join("\n");
 const ev=visibleEvent?`{float a=eventMask(coord)*eventAlpha*${visibleEvent.kind==="lightning"?"0.18":"0.32"};${visibleEvent.kind==="lightning"?"":"a *= 0.35+0.65*patternNoise(coord/max(unit,1.0)-vec2(clock*0.35,clock*0.15));"} vec4 c=vec4(${eventColors[visibleEvent.kind]}*a,a);outColor=c+outColor*(1.0-a);}`:"";
 const shader=`uniform float time;
uniform float unit;
${declarations}
${visibleEvent?"uniform float eventAlpha;":""}
${MASK_HELPERS}
${masks}
${eventMask}
float hashFx(vec2 p){return fract(sin(dot(mod(p,1024.0),vec2(12.9898,78.233)))*43758.5453);}
float noiseFx(vec2 p){vec2 i=floor(p);vec2 v=fract(p);v=v*v*(3.0-2.0*v);return mix(mix(hashFx(i),hashFx(i+vec2(1.0,0.0)),v.x),mix(hashFx(i+vec2(0.0,1.0)),hashFx(i+vec2(1.0,1.0)),v.x),v.y);}
float patternNoise(vec2 p){return ${quality==="low"?"noiseFx(p)":"0.65*noiseFx(p)+0.35*noiseFx(p*2.4+vec2(7.0,3.0))"};}
half4 main(float2 coord){
 float clock=mod(time,1000.0);
 vec4 outColor=vec4(0.0);
 ${maskReads}
 ${fluidCode}
 ${filterCode}
 ${ev}
 return half4(clamp(outColor,0.0,1.0));
}`;
 return {shader,uniforms,hasEvent:!!visibleEvent};
}
