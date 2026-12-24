import {MAX_LIGHTS} from "./lightLimits.ts";
import type {WeatherQuality} from "./weatherSceneModel.ts";
import type {LightFxFallback} from "./lightRenderRecovery.ts";
export const LIGHT_RENDER_STATUS="fr.quentin.tactical-gm-suite/environment/lightRenderStatus";
export type LightRenderStatus={room:string;state:"off"|"blocked"|"empty"|"created"|"error"|"standby";requested:number;resolved:number;skipped:number;fxRequested?:number;fxResolved?:number;fxFallback?:LightFxFallback;zoomBand?:0|1|2|3|4;requestedQuality?:WeatherQuality;effectiveQuality?:WeatherQuality;updateMs?:number};
export function lightRenderStatus(room:string,requested:number,resolved:number,enabled:boolean,present:boolean,error=false,standby=0):LightRenderStatus{
 return {room,state:error?"error":!requested?(standby>0?"standby":"empty"):!enabled?"blocked":!resolved?"blocked":present?"created":"error",requested,resolved,skipped:Math.max(0,requested-resolved)};
}
export function readLightRenderStatus(room:string):LightRenderStatus|null{
 try{const x=JSON.parse(localStorage.getItem(LIGHT_RENDER_STATUS)??"null");return x&&x.room===room&&["off","blocked","empty","created","error","standby"].includes(x.state)&&[x.requested,x.resolved,x.skipped].every(n=>Number.isInteger(n)&&n>=0&&n<=MAX_LIGHTS)&&([x.fxRequested,x.fxResolved].every(n=>n===undefined||Number.isInteger(n)&&n>=0&&n<=MAX_LIGHTS*3))&&(x.fxFallback===undefined||x.fxFallback==="manual"||x.fxFallback==="automatic")&&(x.zoomBand===undefined||[0,1,2,3,4].includes(x.zoomBand))&&[x.requestedQuality,x.effectiveQuality].every(q=>q===undefined||["off","low","medium","high"].includes(q))&&(x.updateMs===undefined||Number.isFinite(x.updateMs)&&x.updateMs>=0&&x.updateMs<=10000)?x:null;}catch{return null;}
}
