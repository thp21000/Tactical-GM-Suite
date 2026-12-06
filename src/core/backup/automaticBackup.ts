import {subscribeRoomMetadata,subscribePlayerChange,subscribeSceneReady,subscribeSceneItems,subscribeSceneMetadata} from "../../core/obr/sdkEvents";
import {LOOT_SYSTEMS,lootLibrarySignal} from "../../features/loot/lootLibraryModel";
import {reachLibrarySignal} from "../../features/range/services/reachLibraryDocument";
import {privateNotesSignal} from "../../features/stats/services/statPrivateNoteModel";
import OBR from "@owlbear-rodeo/sdk";
import {AUTOMATIC_INTERVAL_MS,fingerprintBackup} from "./checkpointPolicy";
import {listCheckpoints,saveCheckpoint} from "../storage/localDatabase";
import {statsPresetSignal} from "../../features/stats/services/statPresetDocuments";
import {localAllowed} from "./backupFormat";
import {readPreferences} from "../storage/preferences";
import {translate} from "../../i18n/translate";
const key=(roomId:string)=>"fr.quentin.tactical-gm-suite/automatic-backup/"+roomId;
export function automaticBackupEnabled(roomId:string){try{return localStorage.getItem(key(roomId))!=="false";}catch{return false;}}
export function setAutomaticBackupEnabled(roomId:string,enabled:boolean){localStorage.setItem(key(roomId),String(enabled));}
export const backupLockName=(roomId:string)=>"tgm-suite:backup:"+roomId;
let started=false;
export function setupAutomaticBackup(){
 if(started||!OBR.isAvailable)return;started=true;
 OBR.onReady(()=>{
  let dirty=true,running=false,reported=false;
  const changed=()=>{dirty=true;};
  subscribeRoomMetadata(changed);
  subscribeSceneItems(changed);
  subscribeSceneReady(changed);
  subscribeSceneMetadata(changed);
  let roleSignature:string|undefined;
  subscribePlayerChange(player=>{const next=JSON.stringify([player.id,player.role]);if(next!==roleSignature){roleSignature=next;changed();}});
  window.addEventListener("storage",event=>{const roomId=OBR.room.id;if(event.key===null||localAllowed("all",roomId,event.key)||event.key===key(roomId)||event.key===statsPresetSignal(roomId)||event.key===privateNotesSignal(roomId)||event.key===reachLibrarySignal(roomId)||LOOT_SYSTEMS.some(system=>event.key===lootLibrarySignal(system)))changed();});
  async function tick(){
   if(running||!dirty)return;
   running=true;
   const roomId=OBR.room.id;
   try{
    if(!roomId||!automaticBackupEnabled(roomId)||await OBR.player.getRole()!=="GM"||!await OBR.scene.isReady())return;
    const work=async()=>{
     if(OBR.room.id!==roomId||await OBR.player.getRole()!=="GM"||!automaticBackupEnabled(roomId)||!await OBR.scene.isReady())return;
     const last=(await listCheckpoints(roomId)).find(c=>c.kind==="automatic");
     if(last&&Date.now()-Date.parse(last.createdAt)<AUTOMATIC_INTERVAL_MS)return;
     dirty=false;
     const {collectBackup}=await import("./backupService");
     const backup=await collectBackup("all");
     if(backup.roomId!==roomId||OBR.room.id!==roomId||await OBR.player.getRole()!=="GM")throw Error("roomMismatch");
     const fingerprint=await fingerprintBackup(backup);
     if(OBR.room.id!==roomId||await OBR.player.getRole()!=="GM"||!automaticBackupEnabled(roomId)||!await OBR.scene.isReady()){dirty=true;return;}
     if(last?.fingerprint!==fingerprint)await saveCheckpoint(backup,{kind:"automatic",fingerprint});
     reported=false;
    };
    if(navigator.locks)await navigator.locks.request(backupLockName(roomId),{ifAvailable:true},async lock=>{if(lock)await work();});
    else await work();
   }catch(error){
    dirty=true;console.warn("[TGM automatic backup]",error);
    if(!reported&&await OBR.player.getRole().catch(()=>null)==="GM"){
     reported=true;void OBR.notification.show(translate(readPreferences().language,"storageAudit.autoError"),"ERROR").catch(()=>undefined);
    }
   }finally{running=false;}
  }
  // No polling of scene data: only collect after a dirty event, at most
  // once per 15-minute tick, while the Owlbear background iframe is alive.
  setInterval(()=>void tick(),AUTOMATIC_INTERVAL_MS);
 });
}
