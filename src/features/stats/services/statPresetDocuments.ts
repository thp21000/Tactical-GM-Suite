import type {StatTrackerPresetMap,StatTrackerState} from "../statTypes";
import {normalizeStatTrackerPresets,normalizeDndStatPresets,STAT_PRESET_TOKEN_TYPES} from "./statPresets.ts";
export const statsPresetKey=(roomId:string)=>"fr.quentin.tactical-gm-suite/stats-presets/"+roomId;
export const statsPresetSignal=(roomId:string)=>"fr.quentin.tactical-gm-suite/stats-presets-revision/"+roomId;
export type PresetDocument={version:1;presets:StatTrackerPresetMap;dndPresets:StatTrackerPresetMap;legacySignature?:string};
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
export function legacyPresetSignature(raw:unknown):string|undefined{
 if(!record(raw)||(!Object.prototype.hasOwnProperty.call(raw,"presets")&&!Object.prototype.hasOwnProperty.call(raw,"dndPresets")))return undefined;
 return JSON.stringify([raw.presets??null,raw.dndPresets??null]);
}
function checkMap(value:unknown){
 if(!record(value))throw Error("statsPresetInvalid");
 for(const type of STAT_PRESET_TOKEN_TYPES){
  const p=value[type];if(!record(p)||!Array.isArray(p.trackers)||p.trackers.some(t=>!record(t)||typeof t.name!=="string"||typeof t.visualType!=="string"||typeof t.iconId!=="string"))throw Error("statsPresetInvalid");
 }
}
export function normalizePresetDocument(raw:unknown):PresetDocument{
 if(!record(raw)||raw.version!==1)throw Error("statsPresetInvalid");
 checkMap(raw.presets);checkMap(raw.dndPresets);
 return {version:1,presets:normalizeStatTrackerPresets(raw.presets),dndPresets:normalizeDndStatPresets(raw.dndPresets),...(typeof raw.legacySignature==="string"?{legacySignature:raw.legacySignature}:{})};
}
export function presetsFromLegacy(raw:unknown):PresetDocument{
 const value=record(raw)?raw:{};
 if(value.presets!==undefined)checkMap(value.presets);
 if(value.dndPresets!==undefined)checkMap(value.dndPresets);
 const signature=legacyPresetSignature(raw);
 return {version:1,presets:normalizeStatTrackerPresets(value.presets),dndPresets:normalizeDndStatPresets(value.dndPresets),...(signature?{legacySignature:signature}:{})};
}
export function ensurePresetDocument(existing:unknown,legacy:unknown):PresetDocument{
 if(existing===undefined)return presetsFromLegacy(legacy);
 const doc=normalizePresetDocument(existing),signature=legacyPresetSignature(legacy);
 if(signature!==undefined&&signature!==doc.legacySignature)throw Error("statsPresetConflict");
 return doc;
}
export function stripRoomPresets<T extends Record<string,unknown>|StatTrackerState>(state:T){
 const {presets:_pf,dndPresets:_dnd,selectedTokenId:_selected,...rest}=state;
 return rest;
}
