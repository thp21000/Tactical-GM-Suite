import {ownsRenderItem,type LocalRenderItem} from "./environmentRenderOwnership.ts";
import type {BoundedSolarPlan} from "./boundedSolarModel.ts";
export type SolarObserved=LocalRenderItem&{id:string;position?:{x:number;y:number};width?:number;height?:number;rotation?:number;scale?:{x:number;y:number};attachedTo?:string;layer?:string;visible?:boolean;effectType?:string;blendMode?:string;sksl?:string;uniforms?:unknown;zIndex?:number;disableAutoZIndex?:boolean};
export type SolarExpected={shader:string;blend:string;uniforms:unknown;z:number;layer?:string;bounded?:BoundedSolarPlan};
// Host serialization can reorder uniforms or round floating-point values.
// Compare semantically, but reject missing, duplicate or nonfinite values.
function sameValue(a:unknown,b:unknown):boolean{
 if(typeof a==="number"&&typeof b==="number")return Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-6*Math.max(1,Math.abs(a),Math.abs(b));
 if(Array.isArray(a)||Array.isArray(b))return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>sameValue(v,b[i]));
 if(a&&b&&typeof a==="object"&&typeof b==="object"){
  const x=a as Record<string,unknown>,y=b as Record<string,unknown>,keys=Object.keys(x);
  return keys.length===Object.keys(y).length&&keys.every(k=>Object.prototype.hasOwnProperty.call(y,k)&&sameValue(x[k],y[k]));
 }
 return a===b;
}
export function solarUniformsEqual(a:unknown,b:unknown){
 if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length)return false;
 const map=new Map<string,unknown>();
 for(const u of a){if(!u||typeof u.name!=="string"||map.has(u.name))return false;map.set(u.name,u.value);}
 const seen=new Set<string>();
 return b.every(u=>{if(!u||typeof u.name!=="string"||seen.has(u.name)||!map.has(u.name))return false;seen.add(u.name);return sameValue(map.get(u.name),u.value);});
}
export function solarRenderMatches(item:SolarObserved,pass:SolarExpected,protectedMode:boolean,checkUniforms=true){
 const b=pass.bounded;
 const geometry=b?item.effectType==="STANDALONE"&&item.position?.x===b.position.x&&item.position?.y===b.position.y&&item.width===b.width&&item.height===b.height&&item.rotation===0&&item.scale?.x===1&&item.scale?.y===1&&item.attachedTo===undefined&&item.zIndex===pass.z&&item.disableAutoZIndex===true:item.effectType==="VIEWPORT"&&(!protectedMode||item.zIndex===pass.z&&item.disableAutoZIndex===true);
 return ownsRenderItem(item,"localSolar")&&item.sksl===pass.shader&&item.layer===(pass.layer??(protectedMode?"DRAWING":"POST_PROCESS"))&&item.visible===true&&geometry&&item.blendMode===pass.blend&&(!checkUniforms||solarUniformsEqual(item.uniforms,pass.uniforms));
}
export function solarRenderVerified(items:readonly SolarObserved[],passes:readonly SolarExpected[],protectedMode:boolean){
 const owned=items.filter(i=>ownsRenderItem(i,"localSolar"));
 if(owned.length!==passes.length)return false;
 const kept=new Set<string>();
 return passes.every(pass=>{const item=owned.find(i=>!kept.has(i.id)&&solarRenderMatches(i,pass,protectedMode));if(!item)return false;kept.add(item.id);return true;});
}
export function solarRenderFingerprint(items:readonly SolarObserved[]){
 return JSON.stringify(items.filter(i=>ownsRenderItem(i,"localSolar")).map(i=>[i.id,i.layer,i.visible,i.effectType,i.blendMode,i.sksl,i.uniforms,i.zIndex,i.disableAutoZIndex,i.position,i.width,i.height,i.rotation,i.scale,i.attachedTo]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
}

// Reuse an existing bounded effect when only its rectangle moved/resized.
// Keep ownership, shader, layer, blending, transform and z-order checks.
export function reusableSolarBounds(item:SolarObserved,pass:SolarExpected,protectedMode:boolean){
 const b=pass.bounded;
 return !!b&&solarRenderMatches({...item,position:b.position,width:b.width,height:b.height},pass,protectedMode,false);
}
