import {nativeAmbientColor} from "./solarAtmosphereModel.ts";
import {MAX_LIGHTS} from "./lightLimits.ts";
import type {WeatherQuality} from "./weatherSceneModel.ts";
import type {LightFxFallback} from "./lightRenderRecovery.ts";
import type {SolarGrade} from "./solarModel.ts";
import type {SolarCompositor} from "./solarCompositorModel.ts";
export type SolarVisualStatus={mode:SolarCompositor;phase:SolarGrade["phase"]|null;brightness:number|null;opacity:number|null;reason:"disabled"|"noGrade"|"noMap"|"daylight"|"applied"|"missing"|"diagnosticMode"};
export const LIGHT_RENDER_STATUS="fr.quentin.tactical-gm-suite/environment/lightRenderStatus";
export type LightRenderMetrics={surfaces:number;maxShaderChars:number;maxUniforms:number;maxSources:number};
export function lightRenderMetrics(items:readonly {sksl?:unknown;uniforms?:unknown}[]):LightRenderMetrics{
 const effects=items.filter(i=>typeof i.sksl==="string");
 return {surfaces:effects.length,maxShaderChars:Math.max(0,...effects.map(i=>(i.sksl as string).length)),maxUniforms:Math.max(0,...effects.map(i=>Array.isArray(i.uniforms)?i.uniforms.length:0)),maxSources:Math.max(0,...effects.map(i=>Array.isArray(i.uniforms)?i.uniforms.filter(u=>typeof u?.name==="string"&&/^lp[0-9]+$/.test(u.name)).length:0))};
}
export type LightRenderStatus={room:string;metrics?:LightRenderMetrics;state:"off"|"blocked"|"empty"|"created"|"error"|"standby";requested:number;resolved:number;skipped:number;wallLimited?:number;fxRequested?:number;fxResolved?:number;fxFallback?:LightFxFallback;zoomBand?:0|1|2|3|4;requestedQuality?:WeatherQuality;effectiveQuality?:WeatherQuality;updateMs?:number;solar?:SolarVisualStatus};
export function lightRenderStatus(room:string,requested:number,resolved:number,enabled:boolean,present:boolean,error=false,standby=0):LightRenderStatus{
 return {room,state:error?"error":!requested?(standby>0?"standby":"empty"):!enabled?"blocked":!resolved?"blocked":present?"created":"error",requested,resolved,skipped:Math.max(0,requested-resolved)};
}
export function readLightRenderStatus(room:string):LightRenderStatus|null{
 try{const x=JSON.parse(localStorage.getItem(LIGHT_RENDER_STATUS)??"null");return x&&x.room===room&&["off","blocked","empty","created","error","standby"].includes(x.state)&&[x.requested,x.resolved,x.skipped].every(n=>Number.isInteger(n)&&n>=0&&n<=MAX_LIGHTS)&&(x.wallLimited===undefined||Number.isInteger(x.wallLimited)&&x.wallLimited>=0&&x.wallLimited<=MAX_LIGHTS)&&([x.fxRequested,x.fxResolved].every(n=>n===undefined||Number.isInteger(n)&&n>=0&&n<=MAX_LIGHTS*3))&&(x.fxFallback===undefined||x.fxFallback==="manual"||x.fxFallback==="automatic")&&(x.zoomBand===undefined||[0,1,2,3,4].includes(x.zoomBand))&&[x.requestedQuality,x.effectiveQuality].every(q=>q===undefined||["off","low","medium","high"].includes(q))&&(x.updateMs===undefined||Number.isFinite(x.updateMs)&&x.updateMs>=0&&x.updateMs<=10000)?x:null;}catch{return null;}
}

// Inspect the verified local effect, not merely the requested solar value.
// This is SDK state readback, not a GPU pixel measurement.
export function solarVisualStatus(mode:SolarCompositor,grade:SolarGrade|null,enabled:boolean,hasMap:boolean,observed:readonly {uniforms?:unknown}[]):SolarVisualStatus{
 const tint=observed.find(item=>Array.isArray(item.uniforms)&&item.uniforms.some(u=>u?.name==="skyAlpha"));
 const raw=Array.isArray(tint?.uniforms)?tint.uniforms.find(u=>u?.name==="skyAlpha")?.value:undefined;
 const opacity=typeof raw==="number"&&Number.isFinite(raw)&&raw>=0&&raw<=1?raw:null;
 return {mode,phase:grade?.phase??null,brightness:grade?.brightness??null,opacity,reason:!enabled?"disabled":mode!=="ambient"&&mode!=="advanced"?"diagnosticMode":!grade?"noGrade":!hasMap?"noMap":opacity!==null?"applied":nativeAmbientColor(grade).alpha===0?"daylight":"missing"};
}

// Ambient-only and emission both use lp0. The dense native composite
// also carries mapPresent to clip ambient darkness to the actual map.
export function hasLightEmissionPass(items:readonly {uniforms?:unknown}[]){
 return items.some(item=>Array.isArray(item.uniforms)&&item.uniforms.some(u=>u?.name==="lp0")&&(!item.uniforms.some(u=>u?.name==="skyAlpha")||item.uniforms.some(u=>u?.name==="mapPresent")));
}
