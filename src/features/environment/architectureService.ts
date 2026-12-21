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
 const value:ArchitectureScene={v:1,paths:state.paths,...(state.sharing?{sharing:state.sharing}:{}),...(state.magicalDarkness?{magicalDarkness:true as const}:{}),...(state.nativeLighting?{nativeLighting:true as const}:{}),...(state.sightLimit?{sightLimit:state.sightLimit}:{}),...(state.sceneConcealment?{sceneConcealment:true as const}:{}),...(enabled?{native:true as const,...(state.playerVision?{playerVision:true as const}:{})}:{})};
 const ok=await commitEnvironmentScene({[ARCHITECTURE_KEY]:meta[ARCHITECTURE_KEY],[FOG_COMPAT_KEY]:meta[FOG_COMPAT_KEY]},{[ARCHITECTURE_KEY]:value},current);
 return ok?{status:enabled?"requested":"off",state:value}:null;
}
