import {ARCHITECTURE_KEY,parseArchitecture,architectureWireRecord} from "./architectureModel";
import OBR,{type Metadata} from "@owlbear-rodeo/sdk";
import {readableEnvironmentRecord} from "./environmentSceneIntegrity";
import {serialExecutor} from "./environmentSafetyModel";
import {equalCanonical} from "./ambienceModel";
import {neutralSceneKeys,neutralSceneEntry} from "./sceneMetadataModel";
const serial=serialExecutor();
const prefix="fr.quentin.tactical-gm-suite/environment/";
/** Final optimistic check under a same-origin browser lock.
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
  // Keep the storage choice centralized for every architecture writer, including vision activation.
  const architecture=changes[ARCHITECTURE_KEY];
  if(architecture!=null){const state=parseArchitecture(architecture);if(!state)throw Error("invalidEnvironmentRecord");changes={...changes,[ARCHITECTURE_KEY]:architectureWireRecord(state)};}
  if(!Object.keys(changes).every(k=>equalCanonical(changes[k],fresh[k]))){
   if(!valid()||await OBR.player.getRole()!=="GM"||!valid())return false;
   await OBR.scene.setMetadata(changes);
  }
  // Persist neutral state before attempting optional removal. Unsupported
  // deletion cannot undo the clear operation.
  const neutral=Object.keys(changes).filter(k=>neutralSceneEntry(k,changes[k]));
  if(neutral.length&&valid())try{await prune(neutral,changes,valid);}catch(error){console.warn("[TGM scene metadata cleanup]",error);}
  return valid();
 };
 return serial(async()=>{
  if(!valid())return false;
  if(typeof navigator!=="undefined"&&navigator.locks?.request)return navigator.locks.request(prefix+"scene-write/"+room,work);
  return work();
 });
}

async function prune(keys:readonly string[],expected:Record<string,unknown>,valid:()=>boolean){
 if(!valid()||!await OBR.scene.isReady()||!valid()||await OBR.player.getRole()!=="GM"||!valid())return 0;
 const fresh=await OBR.scene.getMetadata();if(!valid())return 0;
 const eligible=keys.filter(k=>neutralSceneEntry(k,fresh[k])&&equalCanonical(fresh[k],expected[k]));
 if(!eligible.length)return 0;
 if(await OBR.player.getRole()!=="GM"||!valid())return 0;
 const latest=await OBR.scene.getMetadata();if(!valid())return 0;
 const confirmed=eligible.filter(k=>equalCanonical(latest[k],fresh[k])&&neutralSceneEntry(k,latest[k]));
 if(!confirmed.length)return 0;
 await OBR.scene.setMetadata(Object.fromEntries(confirmed.map(k=>[k,undefined])));
 if(!valid())return 0;
 const after=await OBR.scene.getMetadata();if(!valid())return 0;
 return confirmed.filter(k=>after[k]===undefined).length;
}
export async function pruneNeutralEnvironmentMetadata(current:()=>boolean){
 const room=OBR.room.id,valid=()=>current()&&room===OBR.room.id;
 const work=async()=>{
  if(!valid()||!await OBR.scene.isReady()||!valid()||await OBR.player.getRole()!=="GM"||!valid())return 0;
  const meta=await OBR.scene.getMetadata();if(!valid())return 0;
  return prune(neutralSceneKeys(meta),meta,valid);
 };
 return serial(async()=>typeof navigator!=="undefined"&&navigator.locks?.request?navigator.locks.request(prefix+"scene-write/"+room,work):work());
}
