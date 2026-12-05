import { STORAGE_KEYS } from "../../../core/constants/ids";
import { readJson, removeItem, writeJson } from "../../../core/storage/localStorage";
import type { RangePreferences,RangePreset,RangeDistanceUnit } from "../rangeTypes";
import { defaultRangePresets } from "./rangePresets";
import {rangeUnits} from "./rangeUnits";
export const defaultRangePreferences:RangePreferences={
  measurementMode:"center-to-center",defaultUnit:"grid",selectedPresetId:defaultRangePresets[0]?.id,presets:defaultRangePresets,
  movementSpeed:6,movementUnit:"grid",movementActions:1,movementTerrain:1,rangeOverrideUnit:"grid"
};
const unit=(v:unknown,fallback:RangeDistanceUnit):RangeDistanceUnit=>rangeUnits.includes(v as RangeDistanceUnit)?v as RangeDistanceUnit:fallback;
const positive=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
export function readRangePreferences():RangePreferences{
  const stored=readJson<Partial<RangePreferences>>(STORAGE_KEYS.RANGE_PREFERENCES,{})??{};
  const presets=Array.isArray(stored.presets)?stored.presets.filter((p):p is RangePreset=>!!p&&typeof p.id==="string"&&typeof p.name==="string"&&p.name.trim().length>0&&positive(p.value)&&rangeUnits.includes(p.unit)):defaultRangePresets;
  const list=presets.length?presets:defaultRangePresets;
  return {measurementMode:stored.measurementMode==="edge-to-edge"?"edge-to-edge":"center-to-center",
    defaultUnit:unit(stored.defaultUnit,"grid"),presets:list,selectedPresetId:list.some(p=>p.id===stored.selectedPresetId)?stored.selectedPresetId:list[0]?.id,
    movementSpeed:positive(stored.movementSpeed)?stored.movementSpeed:6,movementUnit:unit(stored.movementUnit,"grid"),
    movementActions:stored.movementActions===2||stored.movementActions===3?stored.movementActions:1,
    movementTerrain:stored.movementTerrain===2||stored.movementTerrain===3?stored.movementTerrain:1,
    rangeOverride:positive(stored.rangeOverride)?stored.rangeOverride:undefined,rangeOverrideUnit:unit(stored.rangeOverrideUnit,"grid")};
}
export function writeRangePreferences(preferences:RangePreferences):boolean{return writeJson(STORAGE_KEYS.RANGE_PREFERENCES,preferences);}
export function resetRangePreferences():RangePreferences{removeItem(STORAGE_KEYS.RANGE_PREFERENCES);return defaultRangePreferences;}
