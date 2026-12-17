import {validHex,colorChannels} from "./colorGradeModel.ts";
export const ATMOSPHERE_KINDS=["arcaneMist","embers","heatHaze"] as const;
export type AtmosphereKind=typeof ATMOSPHERE_KINDS[number];
export type Atmosphere={kind:AtmosphereKind;color:string;opacity:number;speed:number;scale:number};
export function defaultAtmosphere(kind:AtmosphereKind):Atmosphere{
 return {kind,color:kind==="arcaneMist"?"#a68cff":kind==="embers"?"#ffb25e":"#efbe81",opacity:kind==="heatHaze"?15:35,speed:30,scale:100};
}
const int=(x:unknown,min:number,max:number):x is number=>typeof x==="number"&&Number.isInteger(x)&&x>=min&&x<=max;
export function parseAtmosphere(raw:unknown):Atmosphere|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const x=raw as Record<string,unknown>;
 if(typeof x.kind!=="string"||!(ATMOSPHERE_KINDS as readonly string[]).includes(x.kind)||!validHex(x.color)||!int(x.opacity,0,60)||!int(x.speed,0,100)||!int(x.scale,25,300))return null;
 return {kind:x.kind as AtmosphereKind,color:x.color,opacity:x.opacity,speed:x.speed,scale:x.scale};
}
export function atmosphereUniforms(a:Atmosphere,i:number,reduced:boolean){
 return [{name:"atmosphereColor"+i,value:{...colorChannels(a.color),w:a.opacity/100}},{name:"atmosphereMotion"+i,value:{x:reduced?0:a.speed/100,y:a.scale/100}}];
}
// No sampling of the scene; slow translating procedural texture only.
export function atmosphereShader(a:Atmosphere,i:number,weight:string){
 const pattern=a.kind==="arcaneMist"?"smoothstep(0.25,0.85,patternNoise(p*1.7))":a.kind==="embers"?"smoothstep(0.90,0.99,patternNoise(p*8.0))":"smoothstep(0.65,0.95,0.5+0.5*sin(p.x*7.0+patternNoise(p*1.5)*3.0))";
 const motion=a.kind==="embers"?"vec2(0.13,-0.65)":a.kind==="heatHaze"?"vec2(0.08,-0.35)":"vec2(0.22,-0.12)";
 return `{float weight=${weight}*fx${i}.x*atmosphereColor${i}.w;
 if(weight>0.001){
  vec2 p=coord/max(unit,1.0)/max(atmosphereMotion${i}.y,0.25)-${motion}*clock*atmosphereMotion${i}.x;
  float opacity=weight*${pattern};
  vec4 c=vec4(atmosphereColor${i}.xyz*opacity,opacity);
  outColor=c+outColor*(1.0-opacity);
 }}`;
}

// Portable atmospheric looks, independent of the fluid and filter settings.
export const ATMOSPHERE_PRESETS:readonly {id:string;atmosphere:Atmosphere}[]=[
 {id:"enchanted",atmosphere:{kind:"arcaneMist",color:"#a68cff",opacity:35,speed:30,scale:100}},
 {id:"haunted",atmosphere:{kind:"arcaneMist",color:"#a0bdc9",opacity:45,speed:15,scale:180}},
 {id:"toxic",atmosphere:{kind:"arcaneMist",color:"#92c951",opacity:45,speed:25,scale:125}},
 {id:"forge",atmosphere:{kind:"embers",color:"#ffb25e",opacity:45,speed:45,scale:75}},
 {id:"volcano",atmosphere:{kind:"embers",color:"#ff7040",opacity:55,speed:60,scale:125}},
 {id:"desert",atmosphere:{kind:"heatHaze",color:"#efbe81",opacity:20,speed:30,scale:150}}
];
