import {type ArchitectureScene} from "./architectureModel.ts";
import {nativeArchitectureGate,planNativeWalls,reconcileNativeWalls,type NativeWallObserved} from "./nativeArchitectureModel.ts";
import {nativePlayerOwned,NATIVE_PLAYER_OWNER} from "./nativePlayerOwnership.ts";
import {planNativeObserver,type NativeObserver,type NativeSourcePlan} from "./nativeVisionEngineModel.ts";
import {type VisionSystem} from "./environmentModel.ts";
import type {RangeGridInfo} from "../range/rangeTypes";
import {validDpi} from "../range/services/rangeUnits.ts";
import {SPECTRE_PREFIX,providerFingerprint} from "./visionProviderModel.ts";
export const NATIVE_MAX_OBSERVERS=8,NATIVE_MAX_CELLS=12;
export type NativePlayerState="off"|"gm"|"fog"|"provider"|"walls"|"ambient"|"mixed"|"noSources"|"active"|"error";
export type NativePlayerPlan=NativeSourcePlan&{signature:string};
export type NativePlayerItem=NativeWallObserved&{attachedTo?:string;attenuationRadius?:number;sourceRadius?:number;innerAngle?:number;outerAngle?:number;falloff?:number;lightType?:string;disableAutoZIndex?:boolean;disableAttachmentBehavior?:string[]};
export function nativePlayerGate(input:{enabled:boolean;role:string;state:ArchitectureScene|null;paused:boolean;filled:boolean|null;external:boolean;meta:Record<string,unknown>;shared:readonly NativePlayerItem[];local:readonly NativePlayerItem[]|null;bright:boolean;mixed:boolean}):NativePlayerState{
 if(!input.enabled||!input.state?.native||!input.state.playerVision||input.paused)return "off";
 if(input.role!=="PLAYER")return "gm";
 if(input.filled!==true)return "fog";
 if(nativeArchitectureGate(input)!=="active"||input.local===null)return "provider";
 if(JSON.parse(providerFingerprint(input.meta)).some((k:string)=>k.startsWith(SPECTRE_PREFIX))||[...input.shared,...input.local].some(i=>Object.keys(i.metadata).some(k=>k.startsWith(SPECTRE_PREFIX))||i.type==="LIGHT"&&!nativePlayerOwned(i)||i.layer==="FOG"&&i.type!=="WALL"&&!nativePlayerOwned(i)))return "provider";
 if(!input.bright)return "ambient";
 if(input.mixed)return "mixed";
 const delta=reconcileNativeWalls(input.local,planNativeWalls(input.state));
 if(delta.add.length||delta.remove.length)return "walls";
 return "active";
}
export function planPlayerSources(observers:readonly NativeObserver[],viewerId:string,system:VisionSystem,grid:RangeGridInfo,sharing:"individual"|"party"|"group"="individual"):NativePlayerPlan[]{
 if(!validDpi(grid.dpi))return [];
 const plans:NativePlayerPlan[]=[];
 const own=observers.filter(o=>o.assignment?.playerId===viewerId&&o.visible&&!o.hidden&&o.configured);
 const groups=new Set(own.flatMap(o=>o.profile.shareGroup?[o.profile.shareGroup]:[]));
 for(const o of [...observers].sort((a,b)=>Number(b.assignment?.playerId===viewerId)-Number(a.assignment?.playerId===viewerId)||a.id.localeCompare(b.id))){
  const owner=o.assignment?.playerId;
  if(!owner)continue;
  const shared=sharing!=="individual"&&groups.size>0&&!!o.profile.shareGroup&&(sharing==="party"||groups.has(o.profile.shareGroup));
  if(owner!==viewerId&&!shared)continue;
  const result=planNativeObserver({observer:o,viewerId:owner,system,grid,ambient:"bright",mixedLight:false});
  if(!result.ok)continue;
  const source={...result.source,radius:Math.min(result.source.radius,grid.dpi*NATIVE_MAX_CELLS)};
  // Attachment handles position/rotation. Signature covers non-transform parameters.
  const signature=JSON.stringify([source.tokenId,source.radius,source.angle,source.zIndex,o.profile.field?.offset??0]);
  plans.push({...source,signature});
  if(plans.length>=NATIVE_MAX_OBSERVERS)break;
 }
 return plans;
}
const close=(a:number|undefined,b:number)=>typeof a==="number"&&Math.abs(a-b)<.1;
export function playerLightMatches(i:NativePlayerItem,p:NativePlayerPlan){
 return nativePlayerOwned(i)&&i.metadata[NATIVE_PLAYER_OWNER]===p.signature&&i.attachedTo===p.tokenId&&i.visible===true&&i.lightType==="PRIMARY"&&i.zIndex===p.zIndex&&close(i.attenuationRadius,p.radius)&&i.sourceRadius===0&&i.falloff===0&&i.innerAngle===p.angle&&i.outerAngle===p.angle&&i.disableAutoZIndex===true&&i.disableAttachmentBehavior?.includes("COPY")===true&&i.disableAttachmentBehavior?.includes("SCALE")===true;
}
export function reconcilePlayerLights(items:readonly NativePlayerItem[],plans:readonly NativePlayerPlan[]){
 const owned=items.filter(nativePlayerOwned),keep=new Set<string>(),add:NativePlayerPlan[]=[];
 for(const p of plans){const match=owned.find(i=>!keep.has(i.id)&&playerLightMatches(i,p));if(match)keep.add(match.id);else add.push(p);}
 return {add,remove:owned.filter(i=>!keep.has(i.id)).map(i=>i.id)};
}
