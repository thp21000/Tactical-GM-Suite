import {type EventStep,parseEventStep,MAX_EVENT_SECONDS,MAX_EVENT_STEPS} from "./environmentFxModel.ts";
const step=(kind:EventStep["kind"],duration:number,intensity:number,fadeMs=1500):EventStep=>({kind,duration,intensity,fadeMs});
export const EVENT_PRESETS:readonly {id:string;steps:EventStep[]}[]=[
 {id:"stormFront",steps:[step("gust",12,55),step("lightning",6,65),step("mist",18,35,3000)]},
 {id:"arcaneRitual",steps:[step("mist",10,40,2500),step("magic",20,80,4000),step("magic",6,25)]},
 {id:"volcanicAsh",steps:[step("gust",8,45),step("ash",30,70,5000)]},
 {id:"spectralArrival",steps:[step("mist",15,60,3500),step("magic",10,45,2500)]},
 {id:"sandGust",steps:[step("gust",15,75,3000)]},
 {id:"quietMist",steps:[step("mist",30,40,5000)]}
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
