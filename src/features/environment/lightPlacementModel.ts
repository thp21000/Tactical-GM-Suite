import {GRAPHIC_PRESETS,applyGraphicPreset,type GraphicPreset} from "./lightGraphicPresets.ts";
import {newLight,type LightPoint} from "./lightModel.ts";
import {compactNewLight} from "./lightStorageModel.ts";
export const LIGHT_TOOL_ID="fr.quentin.tactical-gm-suite/environment/lightTool";
export const LIGHT_PLACE_MODE=LIGHT_TOOL_ID+"/place";
export const LIGHT_PICKER_ID=LIGHT_TOOL_ID+"/catalog";
export const lightPlacementKey=(room:string)=>LIGHT_TOOL_ID+"/preset/"+room;
export function parsePlacementPreset(raw:unknown):GraphicPreset|null{
 return typeof raw==="string"&&GRAPHIC_PRESETS.includes(raw as GraphicPreset)?raw as GraphicPreset:null;
}
export function readPlacementPreset(room:string){
 try{return parsePlacementPreset(localStorage.getItem(lightPlacementKey(room)));}catch{return null;}
}
export function writePlacementPreset(room:string,preset:GraphicPreset){
 try{if(!parsePlacementPreset(preset))return false;localStorage.setItem(lightPlacementKey(room),preset);return readPlacementPreset(room)===preset;}catch{return false;}
}
export function clearPlacementPreset(room:string){try{localStorage.removeItem(lightPlacementKey(room));}catch{/* optional local setting */}}
export function placedLight(preset:GraphicPreset,id:string,name:string,point:LightPoint,system:string,language:string){
 // Presets never grant direct player vision on creation.
 return compactNewLight(applyGraphicPreset(newLight(id,name,{kind:"fixed",...point}),preset,system,language));
}
