import {commitEnvironmentScene} from "./environmentSceneWrite";
import OBR from "@owlbear-rodeo/sdk";
import {ROOM_LIMIT_BYTES,jsonBytes} from "../../core/storage/roomBudget";
import {CONTEXT_CONFIG_KEY,CONTEXT_ACTIVE_KEY,parseContextConfig,activeContext,type ContextConfig} from "./contextAmbienceModel";
import {equalCanonical} from "./ambienceModel";
export async function writeContextConfig(next:ContextConfig,expected:ContextConfig|null,current:()=>boolean){
 if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current())return false;
 const config=parseContextConfig(next);if(!config||config.owner!==await OBR.player.getId()||!current())return false;
 const fresh=await OBR.scene.getMetadata();
 if(!current()||!equalCanonical(parseContextConfig(fresh[CONTEXT_CONFIG_KEY]),expected))return false;
 const changes={[CONTEXT_CONFIG_KEY]:config,[CONTEXT_ACTIVE_KEY]:{v:1}};
 if(jsonBytes({...fresh,...changes})>=ROOM_LIMIT_BYTES)return false;
 return commitEnvironmentScene({[CONTEXT_CONFIG_KEY]:fresh[CONTEXT_CONFIG_KEY],[CONTEXT_ACTIVE_KEY]:fresh[CONTEXT_ACTIVE_KEY]},changes,current);
}
// Expiry is local and does not rely on a remote GM sending a final clear.
export function createContextExpiry(refresh:()=>void){
 let timer:ReturnType<typeof setTimeout>|undefined;
 const clear=()=>{if(timer!==undefined)clearTimeout(timer);timer=undefined;};
 return {clear,update(meta:Record<string,unknown>){
  clear();const active=activeContext(meta);if(active)timer=setTimeout(()=>{timer=undefined;refresh();},Math.max(1,active.expiresAt-Date.now()+10));
 }};
}
