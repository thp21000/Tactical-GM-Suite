// Compact, strict overrides. Defaults stay in the unchanged Tempest engine.
import type {WeatherKind} from "./weatherSceneModel.ts";
export const LEAF_FORMS=["leaf","maple","petal","feather","confetti","coin"] as const;
export type LeafForm=typeof LEAF_FORMS[number];
export const EFFECT_OPTIONS={rain:["splashes","lightning","veil"],snow:["nearFlakes"],hail:["lightning"],fog:["wisps"],sand:["whirls"],wind:["debris"],embers:["crackle","glow"],leaves:[],fireflies:["glow"],clouds:[],sunrays:["motes"],stars:["deepSpace","nebula","shootingStars"],bubbles:["caustics"],heat:[],lightning:[]} as const satisfies Record<WeatherKind,readonly string[]>;
export const EFFECT_FIELDS=["intensity","direction","speed","scale","opacity","turbulence","gusts","variety","patches"] as const;
export type EffectField=typeof EFFECT_FIELDS[number];
export type EffectSettings=Partial<Record<EffectField,number>>&{enabled?:boolean;color?:string;shape?:LeafForm;options?:Record<string,number>};
export type WeatherStyle="realistic"|"cartoon";
const bounds:Record<EffectField,[number,number]>={intensity:[0,100],direction:[0,359],speed:[25,300],scale:[25,400],opacity:[0,100],turbulence:[0,100],gusts:[0,100],variety:[0,100],patches:[0,100]};
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const int=(x:unknown,min:number,max:number):x is number=>typeof x==="number"&&Number.isInteger(x)&&x>=min&&x<=max;
export function parseEffectSettings(kind:WeatherKind,x:unknown):EffectSettings|null{
 if(!record(x))return null;
 const out:EffectSettings={};
 for(const [key,value] of Object.entries(x)){
  if((EFFECT_FIELDS as readonly string[]).includes(key)){const k=key as EffectField;if(!int(value,...bounds[k]))return null;out[k]=value;}
  else if(key==="enabled"){if(typeof value!=="boolean")return null;out.enabled=value;}
  else if(key==="color"){if(typeof value!=="string"||!/^#[0-9a-f]{6}$/.test(value))return null;out.color=value;}
  else if(key==="shape"){if(kind!=="leaves"||typeof value!=="string"||!(LEAF_FORMS as readonly string[]).includes(value))return null;out.shape=value as LeafForm;}
  else if(key==="options"){
   if(!record(value))return null;
   const opts:Record<string,number>={};for(const [k,v] of Object.entries(value)){if(!(EFFECT_OPTIONS[kind] as readonly string[]).includes(k)||!int(v,0,100))return null;opts[k]=v;}if(Object.keys(opts).length)out.options=opts;
  }else return null;
 }
 return out;
}
export function parseEffectOverrides(x:unknown,kinds:readonly WeatherKind[]):Partial<Record<WeatherKind,EffectSettings>>|null{
 if(!record(x))return null;
 const out:Partial<Record<WeatherKind,EffectSettings>>={};
 for(const [key,value] of Object.entries(x)){
  if(!kinds.includes(key as WeatherKind))return null;
  const parsed=parseEffectSettings(key as WeatherKind,value);if(!parsed)return null;if(Object.keys(parsed).length)out[key as WeatherKind]=parsed;
 }
 return out;
}
export function keepOverrides(settings:Partial<Record<WeatherKind,EffectSettings>>|undefined,kinds:readonly WeatherKind[]){
 const next=Object.fromEntries(kinds.flatMap(k=>settings?.[k]?[[k,settings[k]]]:[])) as Partial<Record<WeatherKind,EffectSettings>>;
 return Object.keys(next).length?next:undefined;
}
export function tintOf(color:string){const n=parseInt(color.slice(1),16);return {x:((n>>16)&255)/255,y:((n>>8)&255)/255,z:(n&255)/255};}
