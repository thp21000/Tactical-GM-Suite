import {FOG_COMPAT_KEY,parseFogCompatibility} from "./fogCompatibilityModel.ts";
import {ARCHITECTURE_KEY,parseArchitecture} from "./architectureModel.ts";
export const LOCAL_FOG_RENDER_ISOLATION="fr.quentin.tactical-gm-suite/environment/fogRenderIsolation";
export const FOG_RENDER_CHANNELS=["solar","weather","fx"] as const;
export type FogRenderChannel=typeof FOG_RENDER_CHANNELS[number];
export type FogRenderSelection=Record<FogRenderChannel,boolean>;
export function parseFogRenderSelection(raw:string|null):FogRenderSelection{
 try{
  const x=JSON.parse(raw??"null");
  if(x&&typeof x==="object"&&!Array.isArray(x)&&FOG_RENDER_CHANNELS.every(k=>typeof x[k]==="boolean"))return {solar:x.solar,weather:x.weather,fx:x.fx};
 }catch{/* invalid local setting: use compatibility mode */}
 return {solar:false,weather:false,fx:false};
}
export function readFogRenderSelection():FogRenderSelection{
 try{return parseFogRenderSelection(localStorage.getItem(LOCAL_FOG_RENDER_ISOLATION));}catch{return parseFogRenderSelection(null);}
}
export function writeFogRenderSelection(value:FogRenderSelection){
 try{localStorage.setItem(LOCAL_FOG_RENDER_ISOLATION,JSON.stringify(value));return FOG_RENDER_CHANNELS.every(k=>readFogRenderSelection()[k]===value[k]);}catch{return false;}
}
// The saved native vision configuration is authoritative, independent of
// the optional graphics quality, user role, or visibility source shape.
// Suppression is local only; it must never change native fog or saved lights.
export function nativeFogConfigured(meta:Record<string,unknown>){
 const state=parseArchitecture(meta[ARCHITECTURE_KEY]);
 return state?.native===true&&state.playerVision===true&&state.autoVision!==false;
}
export function fogViewportAllowed(meta:Record<string,unknown>,channel:FogRenderChannel,selection:FogRenderSelection){
 return !nativeFogConfigured(meta)||selection[channel]===true;
}
export function localFogViewportAllowed(meta:Record<string,unknown>,channel:FogRenderChannel){
 return fogViewportAllowed(meta,channel,readFogRenderSelection());
}

 // An architecture-only TGM scene can still have native walls, triggering
 // the old monochrome protected viewport. Keep its rendering on MAP too.
 // Explicit external compatibility retains its existing protected path.
export function nativeMapLightingConfigured(meta:Record<string,unknown>){
 return nativeFogConfigured(meta)||parseFogCompatibility(meta[FOG_COMPAT_KEY])==="auto"&&parseArchitecture(meta[ARCHITECTURE_KEY])?.native===true;
}
