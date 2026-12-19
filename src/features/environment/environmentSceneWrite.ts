import OBR,{type Metadata} from "@owlbear-rodeo/sdk";
import {jsonBytes,ROOM_LIMIT_BYTES} from "../../core/storage/roomBudget";
import {readableEnvironmentRecord} from "./environmentSceneIntegrity";
import {serialExecutor} from "./environmentSafetyModel";
import {equalCanonical} from "./ambienceModel";
const serial=serialExecutor();
const prefix="fr.quentin.tactical-gm-suite/environment/";
/** Final optimistic check and quota check under a same-origin browser lock.
 * Other browsers and other extensions cannot be locked by this SDK.
 */
export async function commitEnvironmentScene(expected:Record<string,unknown>,changes:Metadata,current:()=>boolean,check?:(fresh:Metadata)=>boolean){
 if(!Object.keys(changes).length||Object.keys(changes).some(k=>!k.startsWith(prefix)))return false;
 const room=OBR.room.id,valid=()=>current()&&room===OBR.room.id;
 const work=async()=>{
  if(!valid()||!await OBR.scene.isReady()||!valid()||await OBR.player.getRole()!=="GM"||!valid())return false;
  const fresh=await OBR.scene.getMetadata();
  if(!valid()||Object.keys(expected).some(k=>!equalCanonical(expected[k],fresh[k]))||check&&!check(fresh))return false;
  if(Object.keys(changes).some(k=>!readableEnvironmentRecord(k,fresh[k])||!readableEnvironmentRecord(k,changes[k])))throw Error("invalidEnvironmentRecord");
  if(jsonBytes({...fresh,...changes})>=ROOM_LIMIT_BYTES)throw Error("sceneQuota");
  if(Object.keys(changes).every(k=>equalCanonical(changes[k],fresh[k])))return true;
  if(!valid()||await OBR.player.getRole()!=="GM"||!valid())return false;
  await OBR.scene.setMetadata(changes);return valid();
 };
 return serial(async()=>{
  if(!valid())return false;
  if(typeof navigator!=="undefined"&&navigator.locks?.request)return navigator.locks.request(prefix+"scene-write/"+room,work);
  return work();
 });
}
