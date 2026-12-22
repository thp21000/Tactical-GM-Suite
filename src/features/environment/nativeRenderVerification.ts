import type {ArchitectureScene} from "./architectureModel.ts";
import {planNativeWalls,reconcileNativeWalls} from "./nativeArchitectureModel.ts";
import {reconcilePlayerLights,type NativePlayerItem,type NativePlayerPlan,type GreyItem} from "./nativePlayerVisionModel.ts";
import {reconcileNativeEmitters,type NativeEmitterPlan} from "./nativeEmitterModel.ts";
import {reconcileNativeAppearance,type AppearancePlan} from "./nativeVisionAppearanceModel.ts";
import {nativePlayerOwned} from "./nativePlayerOwnership.ts";
export function verifyNativeRender(items:readonly (NativePlayerItem&Partial<GreyItem>&{uniforms?:unknown})[],plans:readonly NativePlayerPlan[],emitters:readonly NativeEmitterPlan[],appearance:AppearancePlan|null,state:ArchitectureScene){
 const walls=reconcileNativeWalls(items,planNativeWalls(state)),lights=reconcilePlayerLights(items,plans),secondary=reconcileNativeEmitters(items,emitters),effect=reconcileNativeAppearance(items,appearance);
 const ok=!(walls.add.length||walls.remove.length||lights.add.length||lights.remove.length||secondary.add.length||secondary.remove.length||effect.add||effect.remove.length||effect.update);
 return {ok,sources:items.filter(nativePlayerOwned).length};
}
