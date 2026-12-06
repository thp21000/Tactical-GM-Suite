import type {TranslateFunction} from "../../../i18n/types";
const builtinNames:Record<string,string>={
  "PV": "stats.preset.name.hp",
  "PVT": "stats.preset.name.tempHp",
  "CA": "stats.preset.name.ac",
  "Bouclier": "stats.preset.name.shield",
  "Bouclier CA": "stats.preset.name.shieldAc",
  "Bouclier Solidité": "stats.preset.name.hardness",
  "PV bouclier": "stats.preset.name.shieldHp",
  "Munitions": "stats.preset.name.ammo",
  "PP": "stats.preset.name.platinum",
  "PO": "stats.preset.name.gold",
  "PA": "stats.preset.name.silver",
  "PC": "stats.preset.name.copper",
  "Sort": "stats.preset.name.spell",
  "Point héroïsme": "stats.preset.name.heroPoint",
  "Solidité": "stats.preset.name.objectHardness",
  "État": "stats.preset.name.state",
  "DD": "stats.preset.name.dc",
  "Actif": "stats.preset.name.active",
  "Charges": "stats.preset.name.charges",
  "Compteur": "stats.preset.name.counter",
  "PE": "stats.preset.name.electrum",
  "Inspiration": "stats.preset.name.inspiration",
  "Concentration": "stats.preset.name.concentration",
  "Dés de vie": "stats.preset.name.hitDice",
  "JS contre la mort — réussites": "stats.preset.name.deathSuccess",
  "JS contre la mort — échecs": "stats.preset.name.deathFailure",
  "Emplacements de sort N1": "stats.preset.name.spellSlots1",
  "Emplacements de sort N2": "stats.preset.name.spellSlots2",
  "Emplacements de sort N3": "stats.preset.name.spellSlots3",
  "Emplacements de sort N4": "stats.preset.name.spellSlots4",
  "Emplacements de sort N5": "stats.preset.name.spellSlots5",
  "Emplacements de sort N6": "stats.preset.name.spellSlots6",
  "Emplacements de sort N7": "stats.preset.name.spellSlots7",
  "Emplacements de sort N8": "stats.preset.name.spellSlots8",
  "Emplacements de sort N9": "stats.preset.name.spellSlots9"
};
export function builtinTrackerNameKey(name:string):string|undefined{return Object.prototype.hasOwnProperty.call(builtinNames,name)?builtinNames[name]:undefined;}
export function normalizeTrackerNameKey(name:string,key:unknown):string|undefined{return typeof key==="string"&&builtinTrackerNameKey(name)===key?key:undefined;}
export function trackerDisplayName(tracker:{name:string;nameKey?:string},t:TranslateFunction):string{
 const key=normalizeTrackerNameKey(tracker.name,tracker.nameKey);
 if(!key)return tracker.name;
 const label=t(key);return label===key?tracker.name:label;
}
