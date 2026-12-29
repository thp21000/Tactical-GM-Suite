import {visionFieldFalloff} from "./visionFieldPresets.ts";
import {nativeVisionEdges} from "./nativeBeamEdges.ts";
import {bucketBy,reconcileIndexed} from "./nativeReconcileIndex.ts";
import {reusableMovingBeam,movingVisionTag} from "./nativeMovingLightVision.ts";
import {sightDistance,type SightLimit} from "./perceptionWeatherModel.ts";
import {carriedLightRadius,type NativeEmitterPlan} from "./nativeEmitterModel.ts";
import {type ArchitectureScene} from "./architectureModel.ts";
import {nativeArchitectureGate,planNativeWalls,reconcileNativeWalls,type NativeWallObserved} from "./nativeArchitectureModel.ts";
import {nativePlayerOwned,NATIVE_PLAYER_OWNER,nativeGreyOwned,nativePlayerLightOwned} from "./nativePlayerOwnership.ts";
import {planNativeObserver,type NativeObserver,type NativeSourcePlan} from "./nativeVisionEngineModel.ts";
import {type VisionSystem,type LightLevel} from "./environmentModel.ts";
import type {RangeGridInfo} from "../range/rangeTypes";
import {validDpi} from "../range/services/rangeUnits.ts";
import {SPECTRE_PREFIX,hasRenderedVisionProvider} from "./visionProviderModel.ts";
export const NATIVE_MAX_OBSERVERS=32,NATIVE_COMPLEX_MAX_OBSERVERS=16;
// Kept for legacy callers; the uniform source planner no longer caps by cells.
export const NATIVE_MAX_CELLS=12;
export function nativeObserverBudget(zoned:boolean,usesFixedPatches:boolean){return zoned||usesFixedPatches?NATIVE_COMPLEX_MAX_OBSERVERS:NATIVE_MAX_OBSERVERS;}
export type NativePlayerState="off"|"gm"|"fog"|"provider"|"walls"|"ambient"|"mixed"|"noSources"|"active"|"error";
export type NativePlayerPlan=Omit<NativeSourcePlan,"lightType">&{lightType:"PRIMARY"|"AUXILIARY";signature:string;fixed?:true;gmAttached?:true;band?:"bright"|"dim";innerAngle?:number;falloff?:number};
export type NativePlayerItem=NativeWallObserved&{attachedTo?:string;attenuationRadius?:number;sourceRadius?:number;innerAngle?:number;outerAngle?:number;falloff?:number;lightType?:string;disableAutoZIndex?:boolean;disableAttachmentBehavior?:string[]};
export function nativeVisionProviderConflict(_meta:Record<string,unknown>,shared:readonly NativePlayerItem[],local:readonly NativePlayerItem[]){
 return hasRenderedVisionProvider(SPECTRE_PREFIX,shared,local)||[...shared,...local].some(i=>i.type==="LIGHT"&&!nativePlayerLightOwned(i)||i.layer==="FOG"&&i.type!=="WALL"&&!nativePlayerLightOwned(i));
}
export function nativePlayerGate(input:{enabled:boolean;role:string;allowGM?:boolean;state:ArchitectureScene|null;paused:boolean;filled:boolean|null;external:boolean;meta:Record<string,unknown>;shared:readonly NativePlayerItem[];local:readonly NativePlayerItem[]|null;bright?:boolean;ambient?:LightLevel|null;mixed:boolean}):NativePlayerState{
 if(!input.enabled||!input.state?.native||!input.state.playerVision||input.state.autoVision===false||input.paused)return "off";
 if(input.role!=="PLAYER"&&!(input.role==="GM"&&input.allowGM===true))return "gm";
 if(input.filled!==true)return "fog";
 if(nativeArchitectureGate(input)!=="active"||input.local===null)return "provider";
 if(nativeVisionProviderConflict(input.meta,input.shared,input.local))return "provider";
 const ambient=input.ambient===undefined?(input.bright?"bright":null):input.ambient;
 if(ambient===null)return "ambient";
 if(input.mixed)return "mixed";
 const delta=reconcileNativeWalls(input.local,planNativeWalls(input.state));
 if(delta.add.length||delta.remove.length)return "walls";
 return "active";
}
export function planPlayerSources(observers:readonly NativeObserver[],viewerId:string,system:VisionSystem,grid:RangeGridInfo,sharing:"individual"|"party"|"group"="individual",ambient:LightLevel="bright",magicalDarkness=false,emitters:readonly NativeEmitterPlan[]=[],sightLimit?:SightLimit,observerBudget=NATIVE_MAX_OBSERVERS):NativePlayerPlan[]{
 if(!validDpi(grid.dpi)||!Number.isInteger(observerBudget)||observerBudget<1||observerBudget>NATIVE_MAX_OBSERVERS)return [];
 const plans:NativePlayerPlan[]=[];
 const own=observers.filter(o=>o.assignment?.playerId===viewerId&&o.visible&&!o.hidden&&o.configured&&o.profile.enabled!==false);
 const groups=new Set(own.flatMap(o=>o.profile.shareGroup?[o.profile.shareGroup]:[]));
 for(const o of [...observers].sort((a,b)=>Number(b.assignment?.playerId===viewerId)-Number(a.assignment?.playerId===viewerId)||a.id.localeCompare(b.id))){
  const owner=o.assignment?.playerId;
  if(!owner)continue;
  const shared=sharing!=="individual"&&groups.size>0&&!!o.profile.shareGroup&&(sharing==="party"||groups.has(o.profile.shareGroup));
  if(owner!==viewerId&&!shared)continue;
  let result=planNativeObserver({observer:o,viewerId:owner,system,grid,ambient,mixedLight:false,magicalDarkness});
  const carried=ambient==="dark"&&!magicalDarkness?carriedLightRadius(emitters,o.id,o.profile.elevation??0):0;
  if(carried>0){const lit=planNativeObserver({observer:o,viewerId:owner,system,grid,ambient:"dim",mixedLight:false});if(lit.ok){const radius=Math.min(lit.source.radius,carried);if(!result.ok||radius>=result.source.radius)result={ok:true,source:{...lit.source,radius}};}}
  if(!result.ok)continue;
  // In darkness no secondary light is allowed to widen an observer radius.
  const source={...result.source,radius:Math.min(result.source.radius,sightDistance(sightLimit,grid.dpi)??Infinity),lightType:ambient==="dark"&&emitters.length>0?"AUXILIARY" as const:"PRIMARY" as const};
  // Attachment handles position/rotation. Signature covers non-transform parameters.
  const edges={...nativeVisionEdges(source.angle,"observer"),falloff:visionFieldFalloff(o.profile.field,source.radius,grid)};
  const signature=JSON.stringify([source.tokenId,source.radius,source.angle,source.zIndex,o.profile.field?.offset??0,source.render,source.lightType,edges.innerAngle,edges.falloff]);
  plans.push({...source,...edges,signature});
  if(plans.length>=observerBudget)break;
 }
 return plans;
}
const close=(a:number|undefined,b:number)=>typeof a==="number"&&Math.abs(a-b)<.1;
export function playerLightMatches(i:NativePlayerItem,p:NativePlayerPlan){
 return nativePlayerOwned(i)&&i.layer==="FOG"&&i.metadata[NATIVE_PLAYER_OWNER]===p.signature&&(p.fixed?i.attachedTo===undefined&&i.position?.x===p.position.x&&i.position?.y===p.position.y&&i.rotation===p.rotation:i.attachedTo===p.tokenId)&&i.visible===true&&i.lightType===p.lightType&&i.zIndex===p.zIndex&&close(i.attenuationRadius,p.radius)&&i.sourceRadius===0&&i.falloff===(p.falloff??0)&&i.innerAngle===(p.innerAngle??p.angle)&&i.outerAngle===p.angle&&i.disableAutoZIndex===true&&(p.fixed||i.disableAttachmentBehavior?.includes("COPY")===true&&i.disableAttachmentBehavior?.includes("SCALE")===true&&(i.disableAttachmentBehavior?.includes("VISIBLE")===true)===(p.gmAttached===true));
}
export function reconcilePlayerLights(items:readonly NativePlayerItem[],plans:readonly NativePlayerPlan[]){
 return reconcileIndexed(items,plans,NATIVE_PLAYER_OWNER,nativePlayerOwned,playerLightMatches);
}

// Uniform darkness: local saturation blend only, never scene sampling or fog masking.
export const NATIVE_GREY_SHADER="half4 main(float2 coord) { return half4(0.5, 0.5, 0.5, 1.0); }";
export type GreyItem={id:string;type:string;metadata:Record<string,unknown>;layer:string;visible?:boolean;effectType?:string;blendMode?:string;sksl?:string};
export function reconcileNativeGrey(items:readonly GreyItem[],plans:readonly NativePlayerPlan[]){
 const needed=plans.length>0&&plans.every(p=>p.render==="grey"),owned=items.filter(nativeGreyOwned);
 const keep=needed?owned.find(i=>i.visible===true&&i.layer==="POST_PROCESS"&&i.effectType==="VIEWPORT"&&i.blendMode==="SATURATION"&&i.sksl===NATIVE_GREY_SHADER):undefined;
 return {add:needed&&!keep,remove:owned.filter(i=>i.id!==keep?.id).map(i=>i.id)};
}

// Only invoked after the local SDK role is verified GM. Never persist these
// observer projections or use them in player authorization/transport.
export function gmVisionObservers(observers:readonly NativeObserver[],gmId:string):NativeObserver[]{
 if(!gmId)return [];
 return observers.filter(o=>o.configured&&o.profile.enabled!==false).map(o=>({...o,visible:true,hidden:false,assignment:{playerId:gmId}}));
}
// Native attachments follow drag/rotation in the host, without SDK round trips.
 // Only GM-local lights ignore inherited visibility, so masked NPCs still work.
export function gmVisionPlans(plans:readonly NativePlayerPlan[]):NativePlayerPlan[]{
 return plans.map(p=>p.fixed?p:{...p,gmAttached:true,signature:JSON.stringify(["gm-attached",p.signature])});
}
export function nativeVisionMotionNeedsReplan(zoned:boolean,usesFixedPatches:boolean){return zoned||usesFixedPatches;}


// Stable reuse class excludes position and radius but retains observer,
// emitter, light band and elevation. Unknown signatures are never reused.
export function fixedPatchClass(signature:unknown):string|null{
 if(typeof signature!=="string"||signature.length>4096)return null;
 try{
  const a=JSON.parse(signature);
  if(!Array.isArray(a))return null;
  const validPoint=(p:unknown)=>!!p&&typeof p==="object"&&"x" in p&&"y" in p&&typeof p.x==="number"&&Number.isFinite(p.x)&&typeof p.y==="number"&&Number.isFinite(p.y);
  const number=(n:unknown)=>typeof n==="number"&&Number.isFinite(n);
  if(a.length===7&&a[0]==="fixed-lit"&&typeof a[1]==="string"&&typeof a[2]==="string"&&["bright","dim"].includes(a[3])&&validPoint(a[4])&&number(a[5])&&a[5]>0&&number(a[6]))return JSON.stringify([a[0],a[1],a[2],a[3],a[6]]);
  if(a.length===6&&a[0]==="zone-lit"&&typeof a[1]==="string"&&validPoint(a[2])&&number(a[3])&&a[3]>0&&["bright","dim","dark"].includes(a[4])&&number(a[5]))return JSON.stringify([a[0],a[1],a[4],a[5]]);
 }catch{/* malformed owned item is removed by normal reconciliation */}
 return null;
}
export function reusableFixedPatch(i:NativePlayerItem,p:NativePlayerPlan){
 if(reusableMovingBeam(i,p))return true;
 const key=fixedPatchClass(p.signature);
 return !!key&&p.fixed===true&&p.lightType==="AUXILIARY"&&p.angle===360&&p.rotation===0&&Number.isFinite(p.radius)&&p.radius>0&&[p.position.x,p.position.y].every(Number.isFinite)&&nativePlayerOwned(i)&&i.layer==="FOG"&&i.attachedTo===undefined&&i.visible===true&&i.lightType==="AUXILIARY"&&i.zIndex===p.zIndex&&i.disableAutoZIndex===true&&i.sourceRadius===0&&i.falloff===(p.falloff??0)&&i.innerAngle===(p.innerAngle??p.angle)&&i.outerAngle===360&&i.rotation===0&&!!i.position&&[i.position.x,i.position.y,i.attenuationRadius].every(Number.isFinite)&&fixedPatchClass(i.metadata[NATIVE_PLAYER_OWNER])===key;
}
export type FixedPatchUpdate={id:string;previousSignature:string;plan:NativePlayerPlan};
function reuseClass(signature:unknown){
 const beam=movingVisionTag(signature);
 return beam?JSON.stringify(["beam",beam.id,beam.key,beam.part]):fixedPatchClass(signature);
}
export function reconcileMovingPlayerLights(items:readonly NativePlayerItem[],plans:readonly NativePlayerPlan[]){
 const exact=reconcilePlayerLights(items,plans),removeIds=new Set(exact.remove),available=bucketBy(items.filter(i=>removeIds.has(i.id)),i=>reuseClass(i.metadata[NATIVE_PLAYER_OWNER])),used=new Set<string>(),add:NativePlayerPlan[]=[],update:FixedPatchUpdate[]=[];
 for(const p of exact.add){
  const key=reuseClass(p.signature);let match:NativePlayerItem|undefined,best=Infinity;
  // Find the closest fully validated candidate in one pass. Keep the
  // previous distance/localeCompare tie-break and exact-match priority.
  for(const i of key===null?[]:available.get(key)??[]){
   if(used.has(i.id)||!reusableFixedPatch(i,p))continue;
   const distance=Math.hypot(i.position!.x-p.position.x,i.position!.y-p.position.y);
   if(!match||(distance-best||i.id.localeCompare(match.id))<0){match=i;best=distance;}
  }
  if(!match){add.push(p);continue;}
  used.add(match.id);update.push({id:match.id,previousSignature:match.metadata[NATIVE_PLAYER_OWNER] as string,plan:p});
 }
 return {add,update,remove:exact.remove.filter(id=>!used.has(id))};
}
