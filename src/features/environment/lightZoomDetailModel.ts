// Camera-local level of detail. Use upper bounds of coarse zoom bands so
// small wheel changes do not continually alter uniforms or rebuild shaders.
import {lightEffects,lightFxFields,LIGHT_FX_PRESETS,type LightFxStack} from "./lightFxModel.ts";
export type ZoomDetailBand=0|1|2|3|4;
const thresholds=[.125,.25,.5,1];
const upper=[.125,.25,.5,1,Infinity];
export function zoomDetailBand(scale:unknown,previous:ZoomDetailBand=4):ZoomDetailBand{
 if(typeof scale!=="number"||!Number.isFinite(scale)||scale<=0)return 4;
 let band:number=previous;
 // Hysteresis prevents oscillation near a zoom threshold.
 while(band>0&&scale<thresholds[band-1]*.90)band--;
 while(band<4&&scale>thresholds[band]*1.10)band++;
 return band as ZoomDetailBand;
}
type DetailLight=LightFxStack & {outer:number;lineHalfLength?:number;areaRadius?:number;emitter?:{radius:number};shadowSoftness?:number};
export function lightDetailFactor(l:DetailLight,band:ZoomDetailBand){
 if(band===4||!Number.isFinite(l.outer)||l.outer<=0)return 1;
 // Do not downscale a broad emitter merely because its radial range is small.
 const extent=Math.max(l.lineHalfLength??0,l.areaRadius??0,l.emitter?.radius??0);
 const diameter=2*(l.outer+extent)*upper[band]*1.10;
 return diameter<=48?.35:diameter<=96?.55:diameter<=192?.75:1;
}
export function adaptLightDetail<T extends DetailLight>(sources:readonly T[],band:ZoomDetailBand):T[]{
 return sources.map(l=>{
  const factor=lightDetailFactor(l,band);
  if(factor===1)return l;
  const effects=lightEffects(l).map(f=>f.enabled?{...f,density:Math.max(1,Math.round((f.density??LIGHT_FX_PRESETS[f.kind].density)*factor))}:f);
  return {...l,...lightFxFields(effects),shadowSoftness:factor<=.55?0:l.shadowSoftness};
 });
}
