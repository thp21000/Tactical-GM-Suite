import {parseZoneColorGrade} from "./colorGradeModel.ts";
import {parseZoneWeatherProfile} from "./zoneWeatherModel.ts";
import {emptyWeather,parseWeather,manualWeather,type WeatherScene,type WeatherKind} from "./weatherSceneModel.ts";
import {emptySolar,parseSolar,type SolarScene} from "./solarModel.ts";
import {parseZoneFx,defaultZoneFx,type ZoneFx} from "./environmentFxModel.ts";
import {parseAmbient,type RulesAmbient} from "./visionProfileModel.ts";
import {parseZones,type EnvironmentZone,type ZoneScene} from "./zoneModel.ts";
export const AMBIENCE_FORMAT="tactical-gm-suite.ambiences";
export const ambienceLibraryKey=(roomId:string)=>"fr.quentin.tactical-gm-suite/environment-library/"+roomId;
export const MAX_AMBIENCES=64,MAX_AMBIENCE_BYTES=128*1024;
export const AMBIENCE_CATEGORIES=["forest","mountain","sea","desert","underground","urban","magic","custom"] as const;
export type AmbienceCategory=typeof AMBIENCE_CATEGORIES[number];
export type ZoneStyle=Pick<EnvironmentZone,"weather"|"weatherProfile"|"light"|"ruleLight"|"fx"|"feather"|"colorGrade">;
export type Ambience={id:string;name:string;category:AmbienceCategory;weather:WeatherScene;solar:SolarScene;followWeather:boolean;followSolar:boolean;ambient:RulesAmbient;zoneStyle?:ZoneStyle};
export type AmbienceLibrary={format:typeof AMBIENCE_FORMAT;version:1;presets:Ambience[]};
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const text=(x:unknown,max:number):x is string=>typeof x==="string"&&x.trim().length>0&&x.length<=max;
export function canonical(value:unknown):unknown{
 if(Array.isArray(value))return value.map(canonical);
 if(record(value))return Object.fromEntries(Object.keys(value).sort().filter(k=>value[k]!==undefined).map(k=>[k,canonical(value[k])]));
 return value;
}
export const equalCanonical=(a:unknown,b:unknown)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
export const emptyAmbiences=():AmbienceLibrary=>({format:AMBIENCE_FORMAT,version:1,presets:[]});
function portableFx(fx:ZoneFx):ZoneFx{const {flow:_flow,...style}=fx;return structuredClone(style);}
export function zoneStyleOf(z:EnvironmentZone):ZoneStyle{return {weather:z.weather,...(z.weatherProfile?{weatherProfile:structuredClone(z.weatherProfile)}:{}),light:z.light,ruleLight:z.ruleLight??"inherit",feather:z.feather,...(z.fx?{fx:portableFx(z.fx)}:{}),...(z.colorGrade?{colorGrade:structuredClone(z.colorGrade)}:{})};}
function parseStyle(x:unknown):ZoneStyle|null{
 if(!record(x)||typeof x.weather!=="string"||!["inherit","none","rain","snow","fog","custom"].includes(x.weather)||typeof x.light!=="string"||!["inherit","neutral","dim","dark"].includes(x.light)||typeof x.ruleLight!=="string"||!["inherit","bright","dim","dark"].includes(x.ruleLight)||typeof x.feather!=="number"||!Number.isFinite(x.feather)||x.feather<0||x.feather>200)return null;
 const colorGrade=x.colorGrade===undefined?undefined:parseZoneColorGrade(x.colorGrade);if(colorGrade===null)return null;
 const fx=x.fx===undefined?undefined:parseZoneFx(x.fx);if(fx===null||fx?.flow)return null;
 const weatherProfile=x.weather==="custom"?parseZoneWeatherProfile(x.weatherProfile):undefined;if(weatherProfile===null||x.weather!=="custom"&&x.weatherProfile!==undefined)return null;
 return {weather:x.weather as ZoneStyle["weather"],...(weatherProfile?{weatherProfile}:{}),light:x.light as ZoneStyle["light"],ruleLight:x.ruleLight as ZoneStyle["ruleLight"],feather:x.feather,...(fx?{fx}:{}),...(colorGrade?{colorGrade}:{})};
}
export function parseAmbience(x:unknown):Ambience|null{
 if(!record(x)||!text(x.id,64)||!text(x.name,80)||typeof x.category!=="string"||!(AMBIENCE_CATEGORIES as readonly string[]).includes(x.category)||typeof x.followWeather!=="boolean"||typeof x.followSolar!=="boolean"||!["auto","bright","dim","dark"].includes(String(x.ambient)))return null;
 const weather=parseWeather(x.weather),solar=parseSolar(x.solar);
 if(!equalCanonical(weather,x.weather)||!equalCanonical(solar,x.solar)||weather.auto||solar.mode==="auto"||solar.owner||solar.grade||solar.profiles.some(p=>p.id!=="*")||solar.cycles?.some(p=>p.seasonId!==undefined||p.biomeId!==undefined)||solar.moonProfiles!==undefined)return null;
 const zoneStyle=x.zoneStyle===undefined?undefined:parseStyle(x.zoneStyle);if(zoneStyle===null)return null;
 return {id:x.id,name:x.name,category:x.category as AmbienceCategory,weather,solar,followWeather:x.followWeather,followSolar:x.followSolar,ambient:parseAmbient(x.ambient),...(zoneStyle?{zoneStyle}:{})};
}
export function parseAmbienceLibrary(value:unknown):AmbienceLibrary{
 if(!record(value)||value.format!==AMBIENCE_FORMAT||value.version!==1||!Array.isArray(value.presets)||value.presets.length>MAX_AMBIENCES)throw Error("invalid");
 const presets=value.presets.map(parseAmbience);
 if(presets.some(p=>!p)||new Set(presets.map(p=>p?.id)).size!==presets.length)throw Error("invalid");
 const result:AmbienceLibrary={format:AMBIENCE_FORMAT,version:1,presets:presets as Ambience[]};
 if(new TextEncoder().encode(JSON.stringify(result)).length>MAX_AMBIENCE_BYTES)throw Error("size");
 return result;
}
export function captureAmbience(id:string,name:string,category:AmbienceCategory,weather:WeatherScene,solar:SolarScene,ambient:RulesAmbient,zone?:EnvironmentZone):Ambience|null{
 const {owner:_owner,grade:_grade,cycles,moonProfiles:_moonProfiles,...rest}=solar;
 // Automatic settings are re-bound to the applying GM, never to the source room/player.
 const portableSolar:SolarScene={...rest,mode:solar.mode==="auto"?"manual":solar.mode,profiles:solar.profiles.filter(p=>p.id==="*"),...(cycles?{cycles:cycles.filter(p=>p.seasonId===undefined&&p.biomeId===undefined)}:{})};
 return parseAmbience({id,name,category,weather:manualWeather(weather),solar:portableSolar,followWeather:!!weather.auto,followSolar:solar.mode==="auto",ambient,...(zone?{zoneStyle:zoneStyleOf(zone)}:{})});
}
export function applyAmbience(p:Ambience,owner:string,follow:boolean,zones:ZoneScene,targetId?:string){
 const preset=parseAmbience(p);if(!preset)return null;
 const weather:WeatherScene=follow&&preset.followWeather?{...preset.weather,auto:{owner}}:preset.weather;
 const solar:SolarScene=follow&&preset.followSolar?{...preset.solar,mode:"auto",owner}:preset.solar;
 if(!equalCanonical(weather,parseWeather(weather))||!equalCanonical(solar,parseSolar(solar)))return null;
 let nextZones:ZoneScene|undefined;
 if(targetId){
  if(!preset.zoneStyle||!zones.zones.some(z=>z.id===targetId))return null;
  nextZones=parseZones({...zones,zones:zones.zones.map(z=>z.id===targetId?{...z,...preset.zoneStyle,weatherProfile:preset.zoneStyle!.weatherProfile,fx:preset.zoneStyle!.fx,colorGrade:preset.zoneStyle!.colorGrade}:z)});
  if(nextZones.zones.length!==zones.zones.length)return null;
 }
 return {weather,solar,ambient:preset.ambient,zones:nextZones};
}
type BuiltinSpec={id:string;category:AmbienceCategory;kinds:WeatherKind[];intensity:number;minute:number;indoor?:boolean;ambient?:RulesAmbient;style?:Partial<ZoneFx>;zoneWeather?:ZoneStyle["weather"]};
const specs:BuiltinSpec[]=[
 {id:"forestNight",category:"forest",kinds:["fireflies","fog","stars"],intensity:35,minute:60,ambient:"dark"},
 {id:"forestDawn",category:"forest",kinds:["fog","sunrays","leaves"],intensity:35,minute:360},
 {id:"forestRain",category:"forest",kinds:["rain","wind","leaves"],intensity:60,minute:780},
 {id:"mountainSnow",category:"mountain",kinds:["snow","wind"],intensity:75,minute:660},
 {id:"mountainClear",category:"mountain",kinds:["clouds","sunrays"],intensity:25,minute:720},
 {id:"seaStorm",category:"sea",kinds:["rain","wind","clouds"],intensity:90,minute:1080,style:{fluid:"water",speed:160}},
 {id:"seaMist",category:"sea",kinds:["fog","clouds"],intensity:55,minute:420,style:{fluid:"pool"}},
 {id:"desertHeat",category:"desert",kinds:["sand","wind"],intensity:45,minute:780,style:{fluid:"heat",filter:"sepia"}},
 {id:"desertNight",category:"desert",kinds:["stars","wind"],intensity:25,minute:120},
 {id:"dungeon",category:"underground",kinds:[],intensity:0,minute:720,indoor:true,ambient:"dark",zoneWeather:"none"},
 {id:"volcano",category:"underground",kinds:["embers"],intensity:65,minute:720,indoor:true,ambient:"dark",style:{fluid:"lava",speed:80},zoneWeather:"none"},
 {id:"caveWater",category:"underground",kinds:[],intensity:0,minute:720,indoor:true,ambient:"dark",style:{fluid:"pool",filter:"frost"},zoneWeather:"none"},
 {id:"cityRain",category:"urban",kinds:["rain","clouds"],intensity:55,minute:1140},
 {id:"cityNight",category:"urban",kinds:["fog"],intensity:20,minute:1320},
 {id:"magicForest",category:"magic",kinds:["fireflies","stars","leaves"],intensity:45,minute:1260,style:{filter:"arcane"}},
 {id:"haunted",category:"magic",kinds:["fog","wind"],intensity:60,minute:0,ambient:"dark",style:{fluid:"smoke",filter:"gloom"}}
];
export const BUILTIN_AMBIENCES:Ambience[]=specs.map(s=>({id:"builtin-"+s.id,name:s.id,category:s.category,weather:{...emptyWeather(),kinds:s.kinds,intensity:s.intensity},solar:{...emptySolar(),mode:"manual",minute:s.minute,indoor:!!s.indoor},followWeather:false,followSolar:false,ambient:s.ambient??"auto",...(s.style||s.zoneWeather?{zoneStyle:{weather:s.zoneWeather??"inherit",light:"inherit",ruleLight:"inherit",feather:8,fx:{...defaultZoneFx(),...s.style}}}:{})}));
export function mergeAmbiences(current:AmbienceLibrary,incoming:AmbienceLibrary,makeId:()=>string):AmbienceLibrary{
 const presets=[...current.presets],ids=new Set(presets.map(p=>p.id));
 for(const p of incoming.presets){
  if(presets.some(x=>x.id===p.id&&equalCanonical(x,p)))continue;
  const id=ids.has(p.id)||p.id.startsWith("builtin-")?makeId():p.id;
  if(ids.has(id)||id.startsWith("builtin-"))throw Error("invalid");
  ids.add(id);presets.push({...p,id});
 }
 return parseAmbienceLibrary({...emptyAmbiences(),presets});
}
