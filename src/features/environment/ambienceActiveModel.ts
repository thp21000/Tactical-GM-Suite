import {applyAmbience,equalCanonical,defaultAmbienceParts,type Ambience,type AmbienceParts} from "./ambienceModel.ts";
import {WEATHER_SCENE_KEY,parseWeather,parseWeatherRecord,type WeatherScene} from "./weatherSceneModel.ts";
import {SOLAR_SCENE_KEY,parseSolar,type SolarScene} from "./solarModel.ts";
import {VISION_AMBIENT_KEY,parseAmbient,type RulesAmbient} from "./visionProfileModel.ts";
import {ZONE_SCENE_KEY,parseZone,parseZones,type EnvironmentZone,type ZoneScene} from "./zoneModel.ts";
import {parseColorGrade,type ColorGrade} from "./colorGradeModel.ts";
export const ACTIVE_AMBIENCE_KEY="fr.quentin.tactical-gm-suite/environment/activeAmbience";
export const ACTIVE_AMBIENCE_BYTES=10000;
type Pair<T>={before:T;after:T};
type Style=Pick<EnvironmentZone,"weather"|"weatherProfile"|"light"|"ruleLight"|"feather"|"fx"|"colorGrade">;
export type ActiveAmbience={v:1;id:string;name:string;token:string;weather?:Pair<WeatherScene>;grade?:Pair<ColorGrade|null>;ambient?:Pair<RulesAmbient>;zone?:Pair<Style>&{id:string}};
type Patch=Record<string,WeatherScene|SolarScene|ZoneScene|RulesAmbient|ActiveAmbience|{v:1}>;
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const text=(x:unknown,max:number):x is string=>typeof x==="string"&&x.trim().length>0&&x.length<=max;
const exact=(x:Record<string,unknown>,keys:string[])=>Object.keys(x).every(k=>keys.includes(k));
function styleOf(z:EnvironmentZone):Style{return {weather:z.weather,weatherProfile:z.weatherProfile,light:z.light,ruleLight:z.ruleLight,feather:z.feather,fx:z.fx,colorGrade:z.colorGrade};}
function validStyle(x:unknown):boolean{
 if(!record(x)||!exact(x,["weather","weatherProfile","light","ruleLight","feather","fx","colorGrade"]))return false;
 const z=parseZone({...x,id:"snapshot",name:"snapshot",enabled:true,shape:{k:"rect",x:0,y:0,w:10,h:10}});
 return !!z&&equalCanonical(styleOf(z),x);
}
function pair(x:unknown,valid:(v:unknown)=>boolean,zone=false):boolean{
 return record(x)&&exact(x,zone?["id","before","after"]:["before","after"])&&(!zone||text(x.id,64))&&valid(x.before)&&valid(x.after);
}
const validWeather=(x:unknown)=>!!parseWeatherRecord(x)&&equalCanonical(parseWeatherRecord(x),x);
const validGrade=(x:unknown)=>x===null||!!parseColorGrade(x)&&equalCanonical(parseColorGrade(x),x);
const validAmbient=(x:unknown)=>x==="auto"||x==="bright"||x==="dim"||x==="dark";
export function parseActiveAmbience(x:unknown):ActiveAmbience|null{
 if(!record(x)||x.v!==1||!exact(x,["v","id","name","token","weather","grade","ambient","zone"])||!text(x.id,64)||!text(x.name,80)||!text(x.token,64))return null;
 if(x.weather!==undefined&&!pair(x.weather,validWeather)||x.grade!==undefined&&!pair(x.grade,validGrade)||x.ambient!==undefined&&!pair(x.ambient,validAmbient)||x.zone!==undefined&&!pair(x.zone,validStyle,true))return null;
 if(new TextEncoder().encode(JSON.stringify(x)).length>ACTIVE_AMBIENCE_BYTES)return null;
 return x as ActiveAmbience;
}
export function readableActiveAmbience(raw:unknown){return raw==null||equalCanonical(raw,{v:1})||!!parseActiveAmbience(raw);}
const different=<T>(before:T,after:T):Pair<T>|undefined=>equalCanonical(before,after)?undefined:{before,after};
function safe(meta:Record<string,unknown>,key:string,parsed:unknown){return meta[key]==null||equalCanonical(meta[key],parsed);}
function weatherStillApplied(current:WeatherScene,applied:WeatherScene){
 return equalCanonical(current,applied)||!!applied.auto&&current.auto?.owner===applied.auto.owner&&equalCanonical(current.effects,applied.effects)&&current.style===applied.style;
}
// Only restore components still owned by this application. Never restore an
// entire solar record or zone geometry; the current clock and other zones win.
function restore(meta:Record<string,unknown>,active:ActiveAmbience){
 const patch:Patch={};let skipped=0;
 if(active.weather){const current=parseWeather(meta[WEATHER_SCENE_KEY]);if(safe(meta,WEATHER_SCENE_KEY,current)&&weatherStillApplied(current,active.weather.after))patch[WEATHER_SCENE_KEY]=active.weather.before;else skipped++;}
 if(active.grade){const current=parseSolar(meta[SOLAR_SCENE_KEY]);if(safe(meta,SOLAR_SCENE_KEY,current)&&equalCanonical(current.colorGrade??null,active.grade.after)){
  const {colorGrade:_old,...rest}=current;patch[SOLAR_SCENE_KEY]=active.grade.before?{...rest,colorGrade:active.grade.before}:rest;
 }else skipped++;}
 if(active.ambient){const current=parseAmbient(meta[VISION_AMBIENT_KEY]);if(safe(meta,VISION_AMBIENT_KEY,current)&&current===active.ambient.after)patch[VISION_AMBIENT_KEY]=active.ambient.before;else skipped++;}
 if(active.zone){const zones=parseZones(meta[ZONE_SCENE_KEY]),z=zones.zones.find(z=>z.id===active.zone!.id);
  if(z&&safe(meta,ZONE_SCENE_KEY,zones)&&equalCanonical(styleOf(z),active.zone.after)){
   const next={...zones,zones:zones.zones.map(z=>z.id===active.zone!.id?{...z,...active.zone!.before,weatherProfile:active.zone!.before.weatherProfile,ruleLight:active.zone!.before.ruleLight,fx:active.zone!.before.fx,colorGrade:active.zone!.before.colorGrade}:z)};
   const parsed=parseZones(next);if(equalCanonical(parsed,next))patch[ZONE_SCENE_KEY]=parsed;else skipped++;
  }else skipped++;
 }
 return {patch,skipped};
}
export function planAmbienceRemoval(meta:Record<string,unknown>,token:string){
 const active=parseActiveAmbience(meta[ACTIVE_AMBIENCE_KEY]);if(!active||active.token!==token)return null;
 const {patch,skipped}=restore(meta,active);patch[ACTIVE_AMBIENCE_KEY]={v:1};return {changes:patch,skipped};
}
export function planAmbienceActivation(meta:Record<string,unknown>,preset:Ambience,owner:string,follow:boolean,target:string|undefined,parts:AmbienceParts|undefined,token:string){
 if(!readableActiveAmbience(meta[ACTIVE_AMBIENCE_KEY]))return null;
 const previous=parseActiveAmbience(meta[ACTIVE_AMBIENCE_KEY]);
 const reverted=previous?restore(meta,previous):{patch:{} as Patch,skipped:0};
 const base={...meta,...reverted.patch};
 const weather=parseWeather(base[WEATHER_SCENE_KEY]),solar=parseSolar(base[SOLAR_SCENE_KEY]),ambient=parseAmbient(base[VISION_AMBIENT_KEY]),zones=parseZones(base[ZONE_SCENE_KEY]);
 const chosen=parts??defaultAmbienceParts();
 const selected={...chosen,solar:chosen.solar&&!!preset.solar.colorGrade};
 const value=applyAmbience(preset,owner,follow,zones,target,selected,solar);if(!value)return null;
 const active:ActiveAmbience={v:1,id:preset.id,name:preset.name,token};
 const changes:Patch={...reverted.patch};
 if(value.selected.weather){if(!safe(base,WEATHER_SCENE_KEY,weather))return null;const p=different(weather,value.weather);if(p){active.weather=p;changes[WEATHER_SCENE_KEY]=value.weather;}}
 if(value.selected.solar){if(!safe(base,SOLAR_SCENE_KEY,solar))return null;const p=different(solar.colorGrade??null,value.solar.colorGrade??null);if(p){active.grade=p;changes[SOLAR_SCENE_KEY]=value.solar;}}
 if(value.selected.ambient){if(!safe(base,VISION_AMBIENT_KEY,ambient))return null;const p=different(ambient,value.ambient);if(p){active.ambient=p;changes[VISION_AMBIENT_KEY]=value.ambient;}}
 if(value.zones){if(!safe(base,ZONE_SCENE_KEY,zones))return null;const before=zones.zones.find(z=>z.id===target),after=value.zones.zones.find(z=>z.id===target);if(!before||!after)return null;const p=different(styleOf(before),styleOf(after));if(p){active.zone={...p,id:before.id};changes[ZONE_SCENE_KEY]=value.zones;}}
 if(!parseActiveAmbience(active))return null;
 changes[ACTIVE_AMBIENCE_KEY]=active;return {changes,skipped:reverted.skipped};
}
