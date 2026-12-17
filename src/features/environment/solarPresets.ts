import {defaultSolarCycle,parseSolarCycle,type SolarCycle} from "./solarCycleModel.ts";
import {defaultMoonProfile,parseMoonProfiles,type MoonProfile} from "./moonLightModel.ts";
const look=(brightness:number,tint:string,saturation:number)=>({brightness,tint,saturation});
const cycle=(rise:number,set:number,dawn:number,dusk:number,looks:Partial<SolarCycle["looks"]>):SolarCycle=>{
 const base=defaultSolarCycle({sunrise:rise,sunset:set});
 return {...base,dawnMinutes:dawn,duskMinutes:dusk,looks:{...base.looks,...looks}};
};
export const SOLAR_CYCLE_PRESETS:readonly {id:string;cycle:SolarCycle}[]=[
 {id:"temperate",cycle:defaultSolarCycle()},
 {id:"winter",cycle:cycle(8,16,90,90,{day:look(85,"#e3efff",85),night:look(25,"#b7d0ff",45)})},
 {id:"summer",cycle:cycle(5,21,60,60,{dawn:look(70,"#ffe0b0",85),day:look(100,"#fff4d9",100),dusk:look(65,"#ffc39b",85)})},
 {id:"desert",cycle:cycle(6,19,30,30,{day:look(100,"#ffe8b0",90),night:look(22,"#bdd8ff",45),dusk:look(70,"#ffb37b",90)})},
 {id:"enchanted",cycle:cycle(7,18,120,120,{dawn:look(65,"#d8c6ff",85),day:look(90,"#e2ffd8",90),dusk:look(60,"#efbfff",85),night:look(30,"#b7b2ff",65)})},
 {id:"gloom",cycle:cycle(7,17,60,90,{dawn:look(40,"#bec8cd",45),day:look(62,"#d5e0df",55),dusk:look(35,"#c0becd",40),night:look(15,"#a4b8cb",30),indoor:look(20,"#b3b8c5",40)})}
];
export function solarPreset(id:string){const p=SOLAR_CYCLE_PRESETS.find(p=>p.id===id);return p?parseSolarCycle(p.cycle):null;}
export const MOON_LIGHT_PRESETS:readonly {id:string;intensity:number;color:string}[]=[
 {id:"silver",intensity:100,color:"#dce8ff"},{id:"blue",intensity:80,color:"#79aaff"},{id:"red",intensity:80,color:"#ff7878"},
 {id:"gold",intensity:85,color:"#ffe2a0"},{id:"violet",intensity:70,color:"#c4a0ff"},{id:"faint",intensity:20,color:"#e1e9ff"}
];
// Keep identity, enabled flag and authored time window.
export function moonPreset(id:string,profile:MoonProfile):MoonProfile|null{
 const p=MOON_LIGHT_PRESETS.find(p=>p.id===id);return p?parseMoonProfiles([{...defaultMoonProfile(profile.id),...profile,intensity:p.intensity,color:p.color}])?.[0]??null:null;
}
