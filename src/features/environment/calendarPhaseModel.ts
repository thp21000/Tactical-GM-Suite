import type {CalendarClimate} from "./environmentModel.ts";
import {solarHours,solarCycleBiome,type SolarScene} from "./solarModel.ts";
import {selectSolarCycle} from "./solarCycleModel.ts";
export const CALENDAR_PHASES=["dawn","day","dusk","night"] as const;
export type CalendarPhase=typeof CALENDAR_PHASES[number];
export function calendarPhaseMinute(state:SolarScene,climate:CalendarClimate,phase:CalendarPhase):number|null{
 const cycle=selectSolarCycle(state.cycles??[],climate.seasonId,solarCycleBiome(state,climate.biomeId));
 const hours=cycle??solarHours(state,climate.seasonId);
 const rise=Math.round(hours.sunrise*60),set=Math.round(hours.sunset*60);
 const dawn=cycle?.dawnMinutes??60,dusk=cycle?.duskMinutes??60;
 if(phase==="dawn")return Math.floor((rise-dawn+rise)/2);
 if(phase==="day")return Math.floor((rise+set)/2);
 if(phase==="dusk")return Math.floor(set+dusk/2);
 const start=set+dusk,end=rise-dawn;
 if(start>=1440&&end<=0)return null;
 if(1320>=start)return 1320;
 if(start<1440)return Math.floor((start+1440)/2);
 return Math.floor(end/2);
}
// Advance to the next occurrence rather than rewinding completed events.
export function nextPhaseDelta(current:number,target:number){
 if(!Number.isInteger(current)||!Number.isInteger(target)||current<0||current>1439||target<0||target>1439)return null;
 return (target-current+1440)%1440;
}
