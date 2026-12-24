import {activeLightEffects,lightEffects,lightFxFields,type LightFxStack} from "./lightFxModel.ts";

export const LOCAL_LIGHT_FX_SAFE_MODE="fr.quentin.tactical-gm-suite/environment/lightFxSafeMode";
export type LightFxFallback="manual"|"automatic";
export function readLightFxSafeMode():boolean{
 try{return localStorage.getItem(LOCAL_LIGHT_FX_SAFE_MODE)==="1";}catch{return false;}
}
export function writeLightFxSafeMode(enabled:boolean):boolean{
 try{localStorage.setItem(LOCAL_LIGHT_FX_SAFE_MODE,enabled?"1":"0");return readLightFxSafeMode()===enabled;}catch{return false;}
}
// Local rendering only: no mutation of the scene or its saved FX recipes.
export function withoutLightFx<T extends LightFxStack>(lights:readonly T[]):T[]{
 return lights.map(l=>activeLightEffects(l).length?{...l,...lightFxFields(lightEffects(l).map(f=>f.enabled?{...f,enabled:false}:f))}:l);
}
// Retry once with exactly the same geometry, grade, fog mode and permissions.
// A stale scene must never issue a fallback SDK write.
export async function renderLightWithFallback<T extends LightFxStack>(lights:T[],current:()=>boolean,render:(lights:T[])=>Promise<void>):Promise<{lights:T[];fallback:boolean}>{
 if(!current())return {lights,fallback:false};
 try{await render(lights);return {lights,fallback:false};}
 catch(error){
  if(!current()||!lights.some(l=>activeLightEffects(l).length))throw error;
  const safe=withoutLightFx(lights);
  await render(safe);
  return {lights:safe,fallback:true};
 }
}
