import type {NativePlayerPlan,GreyItem} from "./nativePlayerVisionModel.ts";
import {NATIVE_GREY_SHADER} from "./nativePlayerVisionModel.ts";
import {nativeGreyOwned} from "./nativePlayerOwnership.ts";
import {MAX_LIT_PATCHES} from "./nativeMixedLightModel.ts";
import {MAX_ZONE_VISION_PATCHES} from "./nativeZoneVisionModel.ts";
export const MAX_APPEARANCE_PATCHES=MAX_LIT_PATCHES+MAX_ZONE_VISION_PATCHES;
export type AppearanceUniform={name:string;value:number|{x:number;y:number;z:number}};
export type AppearancePlan={shader:string;uniforms:AppearanceUniform[]};
// World coordinates follow the existing protected lighting shader.
// A transparent SATURATION overlay never samples or moves scene pixels.
// Feathering is inside the validated disk, never outside it.
const mixedGreyShader=(slots:number)=>`
uniform float baseGrey;
${Array.from({length:slots},(_,i)=>"uniform vec3 disk"+i+"; uniform float band"+i+";").join("\n")}
float diskWeight(vec2 p,vec3 disk){
 if(disk.z<=0.0)return 0.0;
 float edge=max(0.5,min(8.0,disk.z*0.16));
 return 1.0-smoothstep(max(0.0,disk.z-edge),disk.z,length(p-disk.xy));
}
half4 main(float2 coord){
 float bright=0.0;
 float dim=0.0;
 ${Array.from({length:slots},(_,i)=>"float w"+i+"=diskWeight(coord,disk"+i+"); bright=max(bright,w"+i+"*step(0.5,band"+i+")); dim=max(dim,w"+i+"*(1.0-step(0.5,band"+i+")));").join("\n")}
 float colorKeep=max(bright,dim*0.65);
 float alpha=clamp(baseGrey*(1.0-colorKeep)+(1.0-baseGrey)*dim*(1.0-bright)*0.25,0.0,1.0);
 return half4(half3(0.5*alpha),half(alpha));
}`;
export const NATIVE_MIXED_GREY_SHADER=mixedGreyShader(8);
const SHADERS=new Map([[8,NATIVE_MIXED_GREY_SHADER],[16,mixedGreyShader(16)],[MAX_APPEARANCE_PATCHES,mixedGreyShader(MAX_APPEARANCE_PATCHES)]]);
export function planNativeAppearance(plans:readonly NativePlayerPlan[],gm=false):AppearancePlan|null{
 // A GM is inspecting the scene, not looking through one character\'s eyes.
 // Do not desaturate the entire map, tokens and colored lighting for the GM.
 if(gm||!plans.length)return null;
 const grey=plans.some(p=>p.render==="grey");
 // A colored direct source or carried-light observer is not represented by
 // the disk mask. Prefer preserving color over globally tinting its coverage.
 if(grey&&plans.some(p=>p.render==="color"&&!(p.fixed&&(p.band==="bright"||p.band==="dim"))))return null;
 const disks=plans.filter(p=>p.fixed&&p.render==="color"&&(p.band==="bright"||p.band==="dim")&&[p.position.x,p.position.y,p.radius].every(Number.isFinite)&&p.radius>0).slice(0,MAX_APPEARANCE_PATCHES);
 if(!disks.length)return grey&&plans.every(p=>p.render==="grey")?{shader:NATIVE_GREY_SHADER,uniforms:[]}:null;
 if(!grey&&!disks.some(p=>p.band==="dim"))return null;
 const slots=disks.length<=8?8:disks.length<=16?16:MAX_APPEARANCE_PATCHES;
 const uniforms:AppearanceUniform[]=[{name:"baseGrey",value:grey?1:0}];
 for(let i=0;i<slots;i++){
  const p=disks[i];
  uniforms.push({name:"disk"+i,value:p?{x:p.position.x,y:p.position.y,z:p.radius}:{x:0,y:0,z:0}},{name:"band"+i,value:p?.band==="bright"?1:0});
 }
 return {shader:SHADERS.get(slots)!,uniforms};
}
export function reconcileNativeAppearance(items:readonly (GreyItem&{uniforms?:unknown})[],plan:AppearancePlan|null){
 const owned=items.filter(nativeGreyOwned);
 const keep=plan?owned.find(i=>i.visible===true&&i.layer==="POST_PROCESS"&&i.effectType==="VIEWPORT"&&i.blendMode==="SATURATION"&&i.sksl===plan.shader):undefined;
 return {add:!!plan&&!keep,remove:owned.filter(i=>i.id!==keep?.id).map(i=>i.id),update:keep&&JSON.stringify(keep.uniforms??[])!==JSON.stringify(plan?.uniforms??[])?keep.id:null};
}
