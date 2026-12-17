import {validateEventSteps} from "./eventPresets.ts";
import type {EventStep} from "./environmentFxModel.ts";
export const EVENT_LIBRARY_FORMAT="tactical-gm-suite.environment-events";
export const MAX_PERSONAL_EVENTS=32,MAX_EVENT_LIBRARY_BYTES=64*1024;
export const eventLibraryKey=(roomId:string)=>"fr.quentin.tactical-gm-suite/environment-event-library/"+roomId;
export type PersonalEvent={id:string;name:string;steps:EventStep[]};
export type EventLibrary={format:typeof EVENT_LIBRARY_FORMAT;version:1;presets:PersonalEvent[]};
export const emptyEventLibrary=():EventLibrary=>({format:EVENT_LIBRARY_FORMAT,version:1,presets:[]});
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const text=(x:unknown,max:number):x is string=>typeof x==="string"&&x.trim().length>0&&x.length<=max;
export function parseEventLibrary(raw:unknown):EventLibrary{
 if(!record(raw)||raw.format!==EVENT_LIBRARY_FORMAT||raw.version!==1||!Array.isArray(raw.presets)||raw.presets.length>MAX_PERSONAL_EVENTS)throw Error("invalid");
 const presets:PersonalEvent[]=[];
 for(const p of raw.presets){
  if(!record(p)||!text(p.id,64)||!text(p.name,80)||presets.some(q=>q.id===p.id))throw Error("invalid");
  const steps=validateEventSteps(p.steps);if(!steps)throw Error("invalid");
  presets.push({id:p.id,name:p.name,steps});
 }
 const result:EventLibrary={...emptyEventLibrary(),presets};
 if(new TextEncoder().encode(JSON.stringify(result)).length>MAX_EVENT_LIBRARY_BYTES)throw Error("size");
 return result;
}
export function mergeEventLibraries(current:EventLibrary,incoming:EventLibrary,makeId:()=>string){
 const presets=[...current.presets];
 for(const p of incoming.presets){
  if(presets.some(q=>JSON.stringify(q)===JSON.stringify(p)))continue;
  const id=presets.some(q=>q.id===p.id)?makeId():p.id;
  presets.push({...p,id});
 }
 return parseEventLibrary({...emptyEventLibrary(),presets});
}
