import type {WeatherQuality} from "./weatherSceneModel.ts";
export const LOCAL_LIGHT_ADAPTIVE="fr.quentin.tactical-gm-suite/environment/lightAdaptiveBudget";
export function readAdaptiveLightBudget(){try{return localStorage.getItem(LOCAL_LIGHT_ADAPTIVE)!=="0";}catch{return true;}}
export function writeAdaptiveLightBudget(enabled:boolean){try{localStorage.setItem(LOCAL_LIGHT_ADAPTIVE,enabled?"1":"0");return readAdaptiveLightBudget()===enabled;}catch{return false;}}
const levels:WeatherQuality[]=["off","low","medium","high"];
// This measures host/SDK update latency, NOT GPU FPS. Never suppress the
// base lighting or reduce mechanical/native fog coverage.
export function createAdaptiveLightBudget(){
 let ceiling:WeatherQuality="high",effective:WeatherQuality="high",active=true,slow=0,fast=0,lastChange=-Infinity,lastMs:number|undefined;
 const reset=(quality:WeatherQuality,enabled:boolean)=>{ceiling=effective=quality;active=enabled;slow=fast=0;lastChange=-Infinity;lastMs=undefined;};
 const configure=(quality:WeatherQuality,enabled:boolean)=>{if(ceiling!==quality||active!==enabled)reset(quality,enabled);return effective;};
 return {reset,configure,quality:()=>effective,measurement:()=>lastMs,observe(ms:number,now:number){
  if(!active||ceiling==="off"||!Number.isFinite(ms)||ms<0||!Number.isFinite(now))return false;
  lastMs=Math.min(10000,Math.round(ms/10)*10);
  if(ms>=100){slow++;fast=0;}else if(ms<=40){fast++;slow=0;}else{slow=fast=0;}
  if(now-lastChange<2500)return false;
  const rank=levels.indexOf(effective),max=levels.indexOf(ceiling);
  const next=slow>=3&&rank>1?rank-1:fast>=8&&rank<max?rank+1:rank;
  if(next===rank)return false;
  effective=levels[next];lastChange=now;slow=fast=0;return true;
 }};
}
