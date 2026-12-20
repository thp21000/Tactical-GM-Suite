import {type EventStep,parseEventStep,MAX_EVENT_SECONDS,MAX_EVENT_STEPS} from "./environmentFxModel.ts";
const step=(kind:EventStep["kind"],duration:number,intensity:number,fadeMs=1500):EventStep=>({kind,duration,intensity,fadeMs});
export const EVENT_PRESETS:readonly {id:string;steps:EventStep[]}[]=[
 {id:"stormFront",steps:[step("gust",12,70),step("lightning",6,80),step("rain",18,65,3000)]},
 {id:"arcaneRitual",steps:[step("mist",10,48,2500),step("magic",20,90,4000),step("magic",6,35)]},
 {id:"volcanicAsh",steps:[step("gust",8,55),step("ash",30,85,5000)]},
 {id:"spectralArrival",steps:[step("mist",15,68,3500),step("magic",10,65,2500)]},
 {id:"sandGust",steps:[step("sand",15,82,3000)]},
 {id:"quietMist",steps:[step("mist",30,48,5000)]},
 {id:"suddenRain",steps:[step("gust",6,45,1500),step("rain",30,90,3000),step("rain",10,40,3000)]},
 {id:"iceBreath",steps:[step("frost",18,92,3000),step("mist",10,45,3000)]},
 {id:"sparkShower",steps:[step("sparks",12,95,2000),step("smoke",12,40,3000)]},
 {id:"smokeRise",steps:[step("smoke",12,50,3000),step("smoke",25,90,5000),step("smoke",10,30,4000)]},
 {id:"sandBurst",steps:[step("sand",20,95,3000),step("sand",10,45,4000)]},
 {id:"leafFall",steps:[step("gust",6,35,1500),step("leaves",24,82,4000)]},
 {id:"arcanePulse",steps:[step("magic",8,45,2000),step("magic",12,95,2500),step("sparks",8,45,2000)]},
 {id:"ashBurst",steps:[step("ash",12,85,2000),step("smoke",18,75,4000),step("ash",10,40,3000)]},
 {id:"distantLightning",steps:[step("mist",10,22,3000),step("lightning",6,60,2000),step("mist",10,20,3000)]}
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
