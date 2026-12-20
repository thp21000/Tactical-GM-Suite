import {type EventStep,parseEventStep,MAX_EVENT_SECONDS,MAX_EVENT_STEPS} from "./environmentFxModel.ts";
const step=(kind:EventStep["kind"],duration:number,intensity:number,fadeMs=1500):EventStep=>({kind,duration,intensity,fadeMs});
export const EVENT_PRESETS:readonly {id:string;steps:EventStep[]}[]=[
 {id:"stormFront",steps:[step("gust",12,55),step("lightning",6,65),step("mist",18,35,3000)]},
 {id:"arcaneRitual",steps:[step("mist",10,40,2500),step("magic",20,80,4000),step("magic",6,25)]},
 {id:"volcanicAsh",steps:[step("gust",8,45),step("ash",30,70,5000)]},
 {id:"spectralArrival",steps:[step("mist",15,60,3500),step("magic",10,45,2500)]},
 {id:"sandGust",steps:[step("gust",15,75,3000)]},
 {id:"quietMist",steps:[step("mist",30,40,5000)]},
 {id:"suddenRain",steps:[step("gust",6,40,1500),step("rain",30,85,3000),step("rain",10,35,3000)]},
 {id:"iceBreath",steps:[step("frost",18,85,3000),step("mist",10,35,3000)]},
 {id:"sparkShower",steps:[step("sparks",12,85,2000),step("smoke",12,30,3000)]},
 {id:"smokeRise",steps:[step("smoke",12,40,3000),step("smoke",25,80,5000),step("smoke",10,25,4000)]},
 {id:"sandBurst",steps:[step("sand",20,90,3000),step("sand",10,35,4000)]},
 {id:"leafFall",steps:[step("gust",6,30,1500),step("leaves",24,75,4000)]},
 {id:"arcanePulse",steps:[step("magic",8,35,2000),step("magic",12,90,2500),step("sparks",8,30,2000)]},
 {id:"ashBurst",steps:[step("ash",12,80,2000),step("smoke",18,65,4000),step("ash",10,30,3000)]},
 {id:"distantLightning",steps:[step("mist",10,25,3000),step("lightning",6,45,2000),step("mist",10,20,3000)]}
];
export function eventPreset(id:string):EventStep[]|null{
 const p=EVENT_PRESETS.find(p=>p.id===id);return p?validateEventSteps(p.steps):null;
}
export function validateEventSteps(raw:unknown):EventStep[]|null{
 if(!Array.isArray(raw)||raw.length<1||raw.length>MAX_EVENT_STEPS)return null;
 const result:EventStep[]=[];
 for(const x of raw){const s=parseEventStep(x);if(!s)return null;result.push(s);}
 return result.reduce((n,s)=>n+s.duration,0)<=MAX_EVENT_SECONDS?result:null;
}
