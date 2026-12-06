import OBR from "@owlbear-rodeo/sdk";
import {modifyLocalDocument,readLocalDocument} from "../../../core/storage/localDatabase";
import {statsPresetKey,statsPresetSignal,ensurePresetDocument,normalizePresetDocument,presetsFromLegacy,type PresetDocument} from "./statPresetDocuments";
import type {StatTrackerState} from "../statTypes";
export {statsPresetKey,statsPresetSignal} from "./statPresetDocuments";
function notify(roomId:string){try{localStorage.setItem(statsPresetSignal(roomId),crypto.randomUUID());}catch(error){console.warn("[Stats models signal]",error);}}
async function requireGm(roomId:string){
 if(OBR.isAvailable&&(!OBR.isReady||OBR.room.id!==roomId||await OBR.player.getRole()!=="GM"))throw Error("gmOnly");
}
export async function readStoredPresets(roomId:string){
 await requireGm(roomId);
 const doc=await readLocalDocument<unknown>(statsPresetKey(roomId));
 await requireGm(roomId);
 return doc===undefined?undefined:normalizePresetDocument(doc);
}
export async function initializeLocalPresets(roomId:string,raw:unknown){
 await requireGm(roomId);
 const existing=await readLocalDocument<PresetDocument>(statsPresetKey(roomId));
 const doc=existing===undefined?await modifyLocalDocument<PresetDocument>(statsPresetKey(roomId),current=>ensurePresetDocument(current,raw)):ensurePresetDocument(existing,raw);
 await requireGm(roomId);
 return doc;
}
export async function saveLocalPresets(roomId:string,state:StatTrackerState,systems:readonly string[],raw:unknown){
 await requireGm(roomId);
 const doc=await modifyLocalDocument<PresetDocument>(statsPresetKey(roomId),current=>{
  const prior=ensurePresetDocument(current,raw);
  return normalizePresetDocument({...prior,...(systems.includes("PF2E")?{presets:state.presets}:{}),...(systems.includes("DND5E")?{dndPresets:state.dndPresets??presetsFromLegacy(undefined).dndPresets}:{})});
 });
 notify(roomId);return doc;
}
export async function restoreLocalPresets(roomId:string,value:unknown){
 await requireGm(roomId);
 const normalized=value===null?presetsFromLegacy(undefined):normalizePresetDocument(value);
 await modifyLocalDocument<PresetDocument>(statsPresetKey(roomId),()=>normalized);
 notify(roomId);
}
