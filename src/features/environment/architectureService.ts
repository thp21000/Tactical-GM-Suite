import {nativeVisionProviderConflict} from "./nativePlayerVisionModel";
import {nativeSceneAmbient} from "./nativeAmbientModel";
import {isPaused,PAUSE_KEY} from "./environmentSafetyModel";
import {VISION_AMBIENT_KEY} from "./visionProfileModel";
import {FOG_COMPAT_KEY,parseFogCompatibility} from "./fogCompatibilityModel";
import {nativeArchitectureGate} from "./nativeArchitectureModel";
import OBR from "@owlbear-rodeo/sdk";
import {ARCHITECTURE_KEY,parseArchitecture,type ArchitectureScene} from "./architectureModel";
import {commitEnvironmentScene} from "./environmentSceneWrite";
export async function writeArchitecture(current:()=>boolean,change:(old:ArchitectureScene)=>ArchitectureScene|null){
 if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current())return null;
 const meta=await OBR.scene.getMetadata();if(!current())return null;
 const old=parseArchitecture(meta[ARCHITECTURE_KEY]);if(!old)throw Error("invalidArchitecture");
 const next=change(old),value=next&&parseArchitecture(next);if(!value)return null;
 return await commitEnvironmentScene({[ARCHITECTURE_KEY]:meta[ARCHITECTURE_KEY]},{[ARCHITECTURE_KEY]:value},current)?value:null;
}

// Explicit GM action; never remove Smoke metadata to obtain ownership.
export async function setNativeArchitecture(enabled:boolean,current:()=>boolean){
 if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current())return null;
 const meta=await OBR.scene.getMetadata();if(!current())return null;
 const state=parseArchitecture(meta[ARCHITECTURE_KEY]);if(!state)return null;
 if(enabled){
  const [shared,local]=await Promise.all([OBR.scene.items.getItems(),OBR.scene.local.getItems().catch(()=>null)]);
  if(!current())return null;
  const gate=nativeArchitectureGate({enabled:true,external:parseFogCompatibility(meta[FOG_COMPAT_KEY])==="external",meta,shared,local});
  if(gate!=="active")return {status:gate,state};
 }
 const value:ArchitectureScene={v:1,paths:state.paths,...(state.collisions===false?{collisions:false as const}:{}),...(state.sharing?{sharing:state.sharing}:{}),...(state.magicalDarkness?{magicalDarkness:true as const}:{}),...(state.nativeLighting?{nativeLighting:true as const}:{}),...(state.solarFogRules?{solarFogRules:true as const}:{}),...(state.sightLimit?{sightLimit:state.sightLimit}:{}),...(state.sceneConcealment?{sceneConcealment:true as const}:{}),...(enabled?{native:true as const,...(state.playerVision?{playerVision:true as const}:{}),...(state.autoVision===false?{autoVision:false as const}:{})}:{autoVision:false as const})};
 const ok=await commitEnvironmentScene({[ARCHITECTURE_KEY]:meta[ARCHITECTURE_KEY],[FOG_COMPAT_KEY]:meta[FOG_COMPAT_KEY]},{[ARCHITECTURE_KEY]:value},current);
 return ok?{status:enabled?"requested":"off",state:value}:null;
}

export async function activateNativeVisionScene(current:()=>boolean,automatic=false){
 if(!current()||!await OBR.scene.isReady()||await OBR.player.getRole()!=="GM"||!current())return {status:"error" as const};
 const meta=await OBR.scene.getMetadata(),state=parseArchitecture(meta[ARCHITECTURE_KEY]);
 if(!state||!current())return {status:"error" as const};
 if(isPaused(meta)||automatic&&(state.autoVision===false||state.native&&state.playerVision))return {status:"off" as const};
 if(nativeSceneAmbient(meta)===null)return {status:"ambient" as const};
 const [shared,local]=await Promise.all([OBR.scene.items.getItems(),OBR.scene.local.getItems().catch(()=>null)]);
 if(!current())return {status:"error" as const};
 const gate=nativeArchitectureGate({enabled:true,external:parseFogCompatibility(meta[FOG_COMPAT_KEY])==="external",meta,shared,local});
 if(gate!=="active")return {status:gate};
 if(local===null||nativeVisionProviderConflict(meta,shared,local))return {status:"provider" as const};
 const {autoVision:_,...rest}=state;
 const value:ArchitectureScene={...rest,native:true,playerVision:true};
 const saved=await commitEnvironmentScene({[ARCHITECTURE_KEY]:meta[ARCHITECTURE_KEY],[FOG_COMPAT_KEY]:meta[FOG_COMPAT_KEY],[VISION_AMBIENT_KEY]:meta[VISION_AMBIENT_KEY],[PAUSE_KEY]:meta[PAUSE_KEY]},{[ARCHITECTURE_KEY]:value},current,fresh=>!isPaused(fresh)&&nativeSceneAmbient(fresh)!==null);
 if(!saved||!current())return {status:"error" as const};
 // Fill only on first initialization or explicit GM activation. A failed
 // fill leaves a configured scene requiring explicit repair, not a refill loop.
 if(await OBR.player.getRole()!=="GM"||!current())return {status:"error" as const};
 const latest=await OBR.scene.getMetadata(),latestState=parseArchitecture(latest[ARCHITECTURE_KEY]);
 if(!current()||!latestState?.playerVision||latestState.autoVision===false||isPaused(latest)||parseFogCompatibility(latest[FOG_COMPAT_KEY])==="external")return {status:"off" as const};
 const filled=await OBR.scene.fog.getFilled();if(!current())return {status:"error" as const};
 if(!filled)await OBR.scene.fog.setFilled(true);
 if(!current()||!await OBR.scene.fog.getFilled()||!current())return {status:"error" as const};
 return {status:"requested" as const,state:value};
}
