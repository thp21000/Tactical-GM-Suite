// Version 2 is a lossless, explicit opt-in wire format. Never abbreviate
// arbitrary values or depend on evolving preset defaults. All alias maps
// are frozen schema contracts; new fields require an explicit alias.
import type {LightScene} from "./lightModel.ts";
import {LIGHT_BYTES,MAX_LIGHTS} from "./lightLimits.ts";
import {jsonBytes} from "../../core/storage/roomBudget.ts";
const fields={id:"i",name:"n",enabled:"e",anchor:"a",unit:"u",bright:"b",outer:"o",shape:"s",direction:"d",coneAngle:"c",color:"k",intensity:"t",animation:"m",walls:"w",animationStrength:"as",animationSpeed:"ap",shadowSoftness:"ss",diffusion:"df",halo:"h",textureRetention:"tr",switchStyle:"sw",fx:"f",fxExtra:"fs",projection:"p",length:"l",beamMotion:"bm",glass:"g",graphicPreset:"gp",vision:"vi",zoneId:"z",day:"dy",decorative:"dc"} as const;
const anchorFields={kind:"k",x:"x",y:"y",itemId:"i",dx:"dx",dy:"dy",linkedTokenId:"lt"} as const;
const fxFields={kind:"k",enabled:"e",density:"d",speed:"s",size:"z",radius:"r",intensity:"i",followWeather:"w",airDirection:"ad",airStrength:"as",turbulence:"t",color:"c"} as const;
const beamFields={mode:"m",speed:"s",reverse:"r",arc:"a",spot:"p",reach:"h"} as const;
const groupFields={id:"i",name:"n",members:"m"} as const;
type Dict=Record<string,unknown>;
type Mapping=Readonly<Record<string,string>>;
const object=(x:unknown):x is Dict=>!!x&&typeof x==="object"&&!Array.isArray(x);
const has=(x:object,k:string)=>Object.prototype.hasOwnProperty.call(x,k);
const reverseAliases=new Map<Mapping,ReadonlyMap<string,string>>([fields,anchorFields,fxFields,beamFields,groupFields].map(map=>[map,new Map(Object.entries(map).map(([key,alias])=>[alias,key]))] as const));
function remap(value:unknown,map:Mapping,decode:boolean):Dict{
 if(!object(value))throw Error("invalid light record");
 const out:Dict={};
 for(const [key,v] of Object.entries(value)){
  if(v===undefined&&!decode)continue;
  const target=decode?reverseAliases.get(map)?.get(key):has(map,key)?map[key]:undefined;
  if(!target)throw Error("unknown light field");
  out[target]=v;
 }
 return out;
}
function source(value:unknown,decode:boolean){
 const x=remap(value,fields,decode);
 const key=(k:keyof typeof fields)=>decode?k:fields[k];
 const nested=(k:keyof typeof fields,map:Mapping)=>{const a=key(k);if(has(x,a))x[a]=remap(x[a],map,decode);};
 nested("anchor",anchorFields);nested("fx",fxFields);nested("beamMotion",beamFields);
 const extra=key("fxExtra");
 if(has(x,extra)){const v=x[extra];if(!Array.isArray(v)||v.length>2)throw Error("invalid FX stack");x[extra]=v.map(f=>remap(f,fxFields,decode));}
 return x;
}
export type CompactLightRecord={v:2;l:Dict[];g?:Dict[]};
export function isCompactLightRecord(raw:unknown){return object(raw)&&raw.v===2;}
export function encodeCompactLights(scene:LightScene):CompactLightRecord{
 return {v:2,l:scene.lights.map(l=>source(l,false)),...(scene.groups?.length?{g:scene.groups.map(g=>remap(g,groupFields,false))}:{})};
}
export function decodeCompactLights(raw:unknown):unknown{
 try{
  if(!object(raw)||raw.v!==2||Object.keys(raw).some(k=>!["v","l","g"].includes(k))||!Array.isArray(raw.l)||raw.l.length>MAX_LIGHTS||jsonBytes(raw)>LIGHT_BYTES)return null;
  if(has(raw,"g")&&(!Array.isArray(raw.g)||raw.g.length>8))return null;
  return {v:1,lights:raw.l.map(l=>source(l,true)),...(Array.isArray(raw.g)?{groups:raw.g.map(g=>remap(g,groupFields,true))}:{})};
 }catch{return null;}
}
// Empty scenes use the original neutral record so cleanup remains possible.
export function lightWireRecord(scene:LightScene,compact:boolean){return compact&&(scene.lights.length>0||!!scene.groups?.length)?encodeCompactLights(scene):scene;}
// Deterministic equality for JSON data, ignoring property order.
export function sameLightWire(a:unknown,b:unknown):boolean{
 if(a===b)return true;
 if(Array.isArray(a)||Array.isArray(b))return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>sameLightWire(v,b[i]));
 if(!object(a)||!object(b))return false;
 const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>has(b,k)&&sameLightWire(a[k],b[k]));
}
