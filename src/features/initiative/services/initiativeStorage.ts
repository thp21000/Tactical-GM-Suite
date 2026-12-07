import {activateBossesAtStart,readBossProfile} from "../../boss/bossModel";
import {compactInitiativeState,initiativeStateSignature,planInitiativeCompaction} from "./initiativeRoomCompaction";
import {subscribeSceneMetadata,subscribeSceneReady} from "../../../core/obr/sdkEvents";
import {readRoomMetadata} from "../../../core/obr/roomGateway";
import {roomGameSystem} from "../../../core/preferences/roomGameSystem";
import {readPreferences} from "../../../core/storage/preferences";
import OBR,{type Metadata} from "@owlbear-rodeo/sdk";
import {ROOM_METADATA_KEYS,SCENE_METADATA_KEYS,STORAGE_KEYS} from "../../../core/constants/ids";
import {readJson,writeJson} from "../../../core/storage/localStorage";
import type {InitiativeEncounterState} from "../initiativeTypes";
import {createEmptyEncounter} from "./initiativeParticipants";
import {normalizeEncounter,finishIfLastEnemyDefeated} from "./initiativeEncounter";
import {readInitiativeSceneSnapshot,refreshEncounterFromSnapshot,syncInitiativeItems} from "./initiativeSceneState";
import {clearChangedTurnRange} from "../../range/services/rangeTurnModel";
import {legacyEncounterForScene} from "./initiativeSceneMigration";

const key=SCENE_METADATA_KEYS.INITIATIVE_STATE;
let emptyScene:InitiativeEncounterState|undefined;
let emptyLocal:InitiativeEncounterState|undefined;
let sceneEpoch=0,sceneListenerInstalled=false;
function installSceneGuard(){
 if(sceneListenerInstalled)return;
 sceneListenerInstalled=true;
 subscribeSceneReady(()=>{sceneEpoch++;emptyScene=undefined;});
}
function captureScene(){
 installSceneGuard();
 const epoch=sceneEpoch,roomId=OBR.room.id;
 return ()=>OBR.isReady&&OBR.room.id===roomId&&sceneEpoch===epoch;
}
const sceneEmpty=()=>emptyScene??=createEmptyEncounter();
function assertCurrent(valid:()=>boolean){if(!valid())throw Error("Initiative: scene changed");}
async function loadCurrent(metadata:Metadata,valid:()=>boolean,legacy?:Metadata){
 const raw=metadata[key];
 if(raw!=null)return {state:normalizeEncounter(raw),migrating:false};
 const room=legacy??await readRoomMetadata();
 assertCurrent(valid);
 const old=room[ROOM_METADATA_KEYS.INITIATIVE_STATE];
 if(old==null)return {state:sceneEmpty(),migrating:false};
 const items=await OBR.scene.items.getItems();
 assertCurrent(valid);
 const migrated=legacyEncounterForScene(normalizeEncounter(old),new Set(items.map(item=>item.id)));
 return {state:migrated??sceneEmpty(),migrating:!!migrated};
}
export async function readInitiativeState():Promise<InitiativeEncounterState>{
 if(OBR.isAvailable){
  if(!OBR.isReady)throw Error("Owlbear not ready");
  const valid=captureScene();
  if(!await OBR.scene.isReady()){assertCurrent(valid);return sceneEmpty();}
  assertCurrent(valid);
  const metadata=await OBR.scene.getMetadata();
  assertCurrent(valid);
  const {state}=await loadCurrent(metadata,valid);
  assertCurrent(valid);return state;
 }
 const state=readJson<unknown>(STORAGE_KEYS.INITIATIVE_FALLBACK_STATE,null);
 return state==null?(emptyLocal??=createEmptyEncounter()):normalizeEncounter(state);
}
export function subscribeToInitiativeState(onChange:(state:InitiativeEncounterState)=>void):()=>void{
 if(!OBR.isReady)return ()=>undefined;
 installSceneGuard();
 let alive=true,ready=false,revision=0,previous:string|undefined,rawSignature:string|undefined;
 const publish=(state:InitiativeEncounterState)=>{
  const signature=initiativeStateSignature(state);
  if(alive&&signature!==previous){previous=signature;onChange(state);}
 };
 const refresh=async()=>{
  const epoch=++revision,valid=captureScene();
  try{
   const state=await readInitiativeState();
   if(alive&&ready&&epoch===revision&&valid())publish(state);
  }catch(error){if(alive&&epoch===revision&&valid())console.warn("[Initiative scene metadata]",error);}
 };
 const offReady=subscribeSceneReady(value=>{
  revision++;ready=value;previous=undefined;rawSignature=undefined;
  if(value)void refresh();else publish(sceneEmpty());
 });
 const offMetadata=subscribeSceneMetadata(metadata=>{
  if(!alive||!ready)return;
  const raw=metadata[key],signature=initiativeStateSignature(raw);
  if(signature===rawSignature)return;
  rawSignature=signature;
  if(raw==null){void refresh();return;}
  revision++;
  try{publish(normalizeEncounter(raw));}catch(error){console.warn("[Initiative scene metadata]",error);}
 });
 const initial=revision;
 void OBR.scene.isReady().then(value=>{
  if(!alive||initial!==revision)return;
  ready=value;if(value)void refresh();else publish(sceneEmpty());
 }).catch(error=>console.warn("[Initiative scene readiness]",error));
 return ()=>{alive=false;revision++;offReady();offMetadata();};
}
let queue:Promise<unknown>=Promise.resolve();
// The scene scope is captured BEFORE entering the queue: switching scenes
// cannot redirect a pending write to a different encounter.
export function mutateInitiativeState(change:(state:InitiativeEncounterState)=>InitiativeEncounterState):Promise<InitiativeEncounterState>{
 const available=OBR.isAvailable;
 const valid=available?captureScene():()=>true;
 const assertScope=()=>assertCurrent(valid);
 const work=async()=>{
  if(available&&(!valid()||await OBR.player.getRole()!=="GM"||!await OBR.scene.isReady()))throw Error("Initiative: GM permission required or scene unavailable");
  assertScope();
  const room=available?await readRoomMetadata():undefined;
  const metadata=available?await OBR.scene.getMetadata():undefined;
  assertScope();
  const loaded=metadata?await loadCurrent(metadata,valid,room):{state:await readInitiativeState(),migrating:false};
  const current=loaded.state;
  const system=room?roomGameSystem(room):readPreferences().gameSystem;
  const snapshot=await readInitiativeSceneSnapshot();
  assertScope();
  if(available&&!snapshot)throw Error("Initiative: scene changed");
  const refreshed=refreshEncounterFromSnapshot(current,system,snapshot);
  const completed=finishIfLastEnemyDefeated(current,refreshed);
  const reconciled=completed!==refreshed?completed:finishIfLastEnemyDefeated(current,refreshEncounterFromSnapshot(change(refreshed),system,snapshot));
  const bossIds=new Set(snapshot?.items.filter(item=>snapshot.profiles.get(item.id)?.tracked&&readBossProfile(item.metadata)).map(item=>item.id)??[]);
  const next=clearChangedTurnRange(current,activateBossesAtStart(current,reconciled,bossIds));
  const changed=next!==current&&initiativeStateSignature(next)!==initiativeStateSignature(current);
  const raw=metadata?.[key];
  const compacted=metadata?(changed||loaded.migrating?compactInitiativeState(next):planInitiativeCompaction(raw)):undefined;
  // Do not write an empty encounter just because the scene was opened.
  // Migration is the only intentional write on a legacy hydration.
  const writeScene=async()=>{
   if(!compacted)return;
   assertScope();
   const latest=await OBR.scene.getMetadata();
   assertScope();
   if(initiativeStateSignature(latest[key])!==initiativeStateSignature(raw))throw Error("Initiative: concurrent encounter change");
   const latestRoom=await readRoomMetadata();
   if(roomGameSystem(latestRoom)!==system)throw Error("Initiative: game system changed");
   if(await OBR.player.getRole()!=="GM")throw Error("Initiative: GM permission required");
   assertScope();
   await OBR.scene.setMetadata({[key]:JSON.parse(JSON.stringify(compacted))});
   assertScope();
  };
  if(snapshot)await syncInitiativeItems(current,next,snapshot,valid);
  if(available){await writeScene();}
  else if(changed&&!writeJson(STORAGE_KEYS.INITIATIVE_FALLBACK_STATE,next))throw Error("Initiative storage unavailable");
  return changed?next:current;
 };
 const run=async()=>{
  if(typeof navigator==="undefined"||!navigator.locks)return work();
  let started=false;
  try{return await navigator.locks.request("tactical-gm-suite:initiative",()=>{started=true;return work();});}
  catch(error){if(started)throw error;return work();}
 };
 const next=queue.catch(()=>undefined).then(run);
 queue=next;
 return next;
}
export function resetInitiativeState(){return mutateInitiativeState(()=>createEmptyEncounter());}
