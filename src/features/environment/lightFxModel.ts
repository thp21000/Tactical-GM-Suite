// Optional local visual embellishments; never inputs to rule visibility.
export const LIGHT_FX_KINDS=["embers","sparks","smoke","heat","ash","magicRays","runes","enchantedDust","divineRays","necroticMist","fireflies","pollen","mist","beamDust","spores","electricArcs","neonInterference","hologram","energyField","spectralVeil"] as const;
export type LightFxKind=typeof LIGHT_FX_KINDS[number];
export type LightFx={kind:LightFxKind;enabled:boolean;density?:number;speed?:number;size?:number;radius?:number;intensity?:number;followWeather?:boolean;airDirection?:number;airStrength?:number;turbulence?:number;color?:string};
type FxDefaults={density:number;speed:number;size:number;radius:number;intensity:number;color:string;family:number;flow:number};
export const LIGHT_FX_PRESETS:Record<LightFxKind,FxDefaults>={
 embers:{density:78,speed:45,size:42,radius:55,intensity:95,color:"#ffac4a",family:0,flow:1},
 sparks:{density:58,speed:75,size:35,radius:48,intensity:100,color:"#ffdf9a",family:1,flow:2},
 smoke:{density:68,speed:35,size:75,radius:60,intensity:70,color:"#85858a",family:2,flow:.35},
 heat:{density:50,speed:35,size:60,radius:45,intensity:40,color:"#ffa66a",family:3,flow:.7},
 ash:{density:60,speed:30,size:24,radius:65,intensity:45,color:"#b1a69b",family:0,flow:-.45},
 magicRays:{density:40,speed:45,size:35,radius:85,intensity:85,color:"#b39aff",family:4,flow:1},
 runes:{density:40,speed:25,size:45,radius:65,intensity:80,color:"#bfa4ff",family:5,flow:.6},
 enchantedDust:{density:65,speed:35,size:25,radius:80,intensity:70,color:"#d5b9ff",family:6,flow:.5},
 divineRays:{density:30,speed:20,size:70,radius:100,intensity:75,color:"#fff0b0",family:4,flow:.35},
 necroticMist:{density:60,speed:25,size:85,radius:75,intensity:60,color:"#9ec26b",family:2,flow:-.3},
 fireflies:{density:45,speed:30,size:32,radius:90,intensity:80,color:"#caff71",family:6,flow:.8},
 pollen:{density:65,speed:20,size:23,radius:85,intensity:55,color:"#f3dc90",family:0,flow:.2},
 mist:{density:55,speed:20,size:90,radius:90,intensity:38,color:"#b9d1da",family:2,flow:.15},
 beamDust:{density:85,speed:20,size:30,radius:100,intensity:75,color:"#fff3d4",family:0,flow:.12},
 spores:{density:55,speed:18,size:40,radius:75,intensity:65,color:"#8ad8bf",family:6,flow:.25},
 electricArcs:{density:50,speed:65,size:38,radius:65,intensity:95,color:"#a6ddff",family:7,flow:1.4},
 neonInterference:{density:60,speed:50,size:35,radius:70,intensity:75,color:"#ff83eb",family:8,flow:1},
 hologram:{density:55,speed:40,size:40,radius:70,intensity:70,color:"#73dcff",family:8,flow:.6},
 energyField:{density:45,speed:35,size:55,radius:80,intensity:85,color:"#81efff",family:9,flow:.7},
 spectralVeil:{density:50,speed:25,size:80,radius:90,intensity:55,color:"#b7b7ef",family:3,flow:-.4}
};
const num=(v:unknown,min:number,max:number):v is number=>typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max;
export function parseLightFx(value:unknown):LightFx|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const x=value as Record<string,unknown>;
 if(!LIGHT_FX_KINDS.includes(x.kind as LightFxKind)||typeof x.enabled!=="boolean")return null;
 const result:LightFx={kind:x.kind as LightFxKind,enabled:x.enabled};
 for(const k of ["density","speed","size","radius","intensity"] as const){
  if(x[k]!==undefined){const v=x[k];if(!num(v,k==="radius"||k==="size"?10:0,100))return null;result[k]=Math.round(v);}
 }
 if(x.followWeather!==undefined){if(typeof x.followWeather!=="boolean")return null;if(x.followWeather)result.followWeather=true;}
 for(const k of ["airStrength","turbulence"] as const){if(x[k]!==undefined){if(!num(x[k],0,100))return null;result[k]=Math.round(x[k]);}}
 if(x.airDirection!==undefined){if(!num(x.airDirection,0,360))return null;result.airDirection=Math.round(x.airDirection)%360;}
 if(x.color!==undefined){if(typeof x.color!=="string"||!/^#[0-9a-f]{6}$/i.test(x.color))return null;result.color=x.color.toLowerCase();}
 return result;
}
// Preserve the legacy first FX field; additional effects use a compact
// optional array. Existing scenes do not require migration.
export const MAX_LIGHT_FX=3;
export type LightFxStack={fx?:LightFx;fxExtra?:LightFx[]};
export function lightEffects(l:LightFxStack):LightFx[]{return [...(l.fx?[l.fx]:[]),...(l.fxExtra??[])];}
export function activeLightEffects(l:LightFxStack){return lightEffects(l).filter(f=>f.enabled);}
export function lightFxFields(effects:readonly LightFx[]):LightFxStack{
 return {fx:effects[0],fxExtra:effects.length>1?effects.slice(1):undefined};
}
export function parseLightFxStack(fx:unknown,extra:unknown):LightFxStack|null{
 if(extra!==undefined&&(!Array.isArray(extra)||extra.length<1||extra.length>=MAX_LIGHT_FX||fx===undefined))return null;
 const raw=[...(fx===undefined?[]:[fx]),...(Array.isArray(extra)?extra:[])],effects=raw.map(parseLightFx);
 if(effects.some(f=>!f)||new Set(effects.map(f=>f?.kind)).size!==effects.length)return null;
 return lightFxFields(effects as LightFx[]);
}
export function widestLightFx(l:LightFxStack){
 return activeLightEffects(l).reduce<LightFx|undefined>((best,f)=>!best||(f.radius??LIGHT_FX_PRESETS[f.kind].radius)>(best.radius??LIGHT_FX_PRESETS[best.kind].radius)?f:best,undefined);
}
export function lightFxSettings(fx:LightFx,lightColor:string){
 return {...LIGHT_FX_PRESETS[fx.kind],followWeather:false,airDirection:90,airStrength:0,turbulence:50,...fx,color:fx.color??lightColor};
}
const recommendations:Record<string,LightFxKind>={torch:"sparks",lantern:"beamDust",campfire:"embers",magic:"magicRays",beam:"beamDust",candle:"smoke",hooded:"beamDust",spotlight:"beamDust",window:"beamDust",glow:"fireflies",embers:"ash",flashlight:"beamDust",streetLamp:"pollen",neon:"neonInterference",emergency:"electricArcs",reactor:"energyField"};
export function recommendedLightFx(preset:string):LightFx|undefined{
 const kind=recommendations[preset];return kind?{kind,enabled:false}:undefined;
}
export function lightFxBudget(quality:string,animate:boolean){return !animate||quality==="off"?0:quality==="low"?3:quality==="medium"?6:12;}
// Stable source order; never remove or alter the saved configuration.
export function budgetLightFx<T extends LightFxStack>(sources:readonly T[],quality:string,animate:boolean):T[]{
 let remaining=lightFxBudget(quality,animate);
 const stacks=sources.map(lightEffects),results=stacks.map(effects=>[...effects]);
 // Give each source its first effect before allocating additional effects.
 // A campfire in medium/high can retain all three if budget permits.
 for(let slot=0;slot<MAX_LIGHT_FX;slot++)for(let i=0;i<stacks.length;i++){
  const fx=stacks[i][slot];if(!fx?.enabled)continue;
  const p=LIGHT_FX_PRESETS[fx.kind],density=fx.density??p.density,intensity=fx.intensity??p.intensity;
  const cost=quality!=="high"&&[0,1,2,3,6,7].includes(p.family)?2:1;
  if(density<=0||intensity<=0||remaining<cost){results[i][slot]={...fx,enabled:false};continue;}
  remaining-=cost;
  if(quality!=="high")results[i][slot]={...fx,density:Math.round(density*(quality==="low"?.65:.85))};
 }
 return sources.map((l,i)=>results[i].every((f,j)=>f===stacks[i][j])?l:{...l,...lightFxFields(results[i])});
}

// Local-only GPU quality policy. Never alter source ranges, rules, saved
// presets or the central hard ray through walls.
export function budgetLightFrame<T extends LightFxStack & {shadowSoftness?:number;segments:readonly unknown[]}>(sources:readonly T[],quality:string,animate:boolean):T[]{
 return budgetLightFx(sources,quality,animate).map(l=>{
  if(l.segments.length>24||quality==="low"||quality==="medium"&&l.segments.length>12)return {...l,shadowSoftness:0};
  return l;
 });
}

// Direction is relative to the emitter: 0 forward, 90 right.
// The magnitude is a visual drift fraction, not a meteorological velocity.
export function lightFxAirflow(kind:LightFxKind){
 return ["embers","sparks","smoke","ash","enchantedDust","necroticMist","fireflies","pollen","mist","beamDust","spores","spectralVeil"].includes(kind);
}
export function lightFxAirVector(fx:LightFx){
 const s=lightFxSettings(fx,"#ffffff"),a=s.airDirection*Math.PI/180,amount=lightFxAirflow(fx.kind)&&!s.followWeather?s.airStrength/100:0;
 return {x:Math.sin(a)*amount,y:Math.cos(a)*amount,z:s.turbulence/100};
}
