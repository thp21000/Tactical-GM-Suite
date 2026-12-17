import {deriveSolar,type SolarScene} from "./solarModel.ts";
import {phaseLight,type CalendarClimate,type DayPhase,type LightLevel} from "./environmentModel.ts";
export type SolarSample={minute:number;brightness:number;withoutMoons:number;phase:DayPhase;light:LightLevel;tint:[number,number,number]};
export const SOLAR_PREVIEW_STEP=15;
export function solarDailyPreview(state:SolarScene,climate?:CalendarClimate):SolarSample[]|null{
 if(state.mode==="off"||state.mode==="auto"&&!climate)return null;
 // Hold the current date, weather and phase data constant. The endpoint
 // is the final minute of the same day, not the next day's forecast.
 const sample=(minute:number):SolarSample=>{
  const m=Math.min(1439,minute),c=climate?{...climate,hour:Math.floor(m/60),minute:m%60}:undefined;
  const s={...state,minute:m},g=deriveSolar(s,c),withoutMoons=deriveSolar({...s,moons:false},c).brightness;
  return {minute,brightness:g.brightness,withoutMoons,phase:g.phase,light:phaseLight(g.phase),tint:g.tint};
 };
 return Array.from({length:97},(_,i)=>sample(i*SOLAR_PREVIEW_STEP));
}
export function solarPreviewBands(samples:readonly SolarSample[]){
 const bands:{start:number;end:number;phase:DayPhase;light:LightLevel}[]=[];
 for(let i=0;i<samples.length-1;i++){
  const s=samples[i],next=samples[i+1],last=bands[bands.length-1];
  if(last&&last.phase===s.phase)last.end=next.minute;
  else bands.push({start:s.minute,end:next.minute,phase:s.phase,light:s.light});
 }
 return bands;
}
