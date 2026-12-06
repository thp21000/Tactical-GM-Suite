import {builtinTrackerNameKey,normalizeTrackerNameKey} from "./statPresetNames.ts";
import {normalizeTrackerRole} from "./statTrackerRoles.ts";
import { finiteOptional, normalizeTrackerNumbers } from "./statTrackerNumbers.ts";
import { STAT_TOKEN_TYPE_LABELS } from "./statLabels.ts";
import type {
  StatTokenType,
  StatTracker,
  StatTrackerInput,
  StatTrackerPreset,
  StatTrackerPresetMap,
  StatTrackerState,
  StatTrackerSkinId,
  StatTrackerVisibility,
  StatTrackerVisualType,
} from "../statTypes";

export const STAT_PRESET_TOKEN_TYPES: StatTokenType[] = [
  "pc",
  "npc",
  "enemy",
  "mount",
  "object",
  "trap",
  "familiar",
  "other",
];

function now(): string {
  return new Date().toISOString();
}

function bar(
  name: string,
  iconId: string,
  current: number,
  max: number,
  options: Partial<StatTrackerInput> = {},
): StatTrackerInput {
  return {
    name,
    nameKey:builtinTrackerNameKey(name),
    visualType: "bar",
    iconId,
    current,
    max,
    visibility: "public",
    canPlayerEdit: false,
    showOnToken: false,
    ...options,
  };
}

function counter(
  name: string,
  iconId: string,
  value: number,
  options: Partial<StatTrackerInput> = {},
): StatTrackerInput {
  return {
    name,
    nameKey:builtinTrackerNameKey(name),
    visualType: "counter",
    iconId,
    value,
    visibility: "public",
    canPlayerEdit: false,
    showOnToken: false,
    ...options,
  };
}

function readonly(
  name: string,
  iconId: string,
  value: number,
  options: Partial<StatTrackerInput> = {},
): StatTrackerInput {
  return {
    name,
    nameKey:builtinTrackerNameKey(name),
    visualType: "readonly",
    iconId,
    value,
    visibility: "public",
    canPlayerEdit: false,
    showOnToken: false,
    ...options,
  };
}

function toggle(
  name: string,
  iconId: string,
  enabled: boolean,
  options: Partial<StatTrackerInput> = {},
): StatTrackerInput {
  return {
    name,
    nameKey:builtinTrackerNameKey(name),
    visualType: "toggle",
    iconId,
    enabled,
    visibility: "public",
    canPlayerEdit: false,
    showOnToken: false,
    ...options,
  };
}

function cloneTrackerInput(tracker: StatTrackerInput): StatTrackerInput {
  return { ...tracker };
}

function clonePreset(preset: StatTrackerPreset): StatTrackerPreset {
  return {
    ...preset,
    trackers: preset.trackers.map(cloneTrackerInput),
  };
}

function withTimestamp(preset: Omit<StatTrackerPreset, "createdAt" | "updatedAt">): StatTrackerPreset {
  const timestamp = now();

  return {
    ...preset,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

const DEFAULT_PRESETS: StatTrackerPresetMap = {
  pc: withTimestamp({
    id: "preset-pc",
    label: "PJ",
    tokenType: "pc",
    trackers: [
      bar("PV", "heart", 10, 10, { semanticRole:"hp", canPlayerEdit: true }),
      counter("PVT", "temp-heart", 0, {semanticRole:"tempHp", canPlayerEdit: true }),
      toggle("Bouclier", "shield", false, { canPlayerEdit: true }),
      readonly("CA", "armor", 10, {semanticRole:"ac"}),
      readonly("Bouclier CA", "shield", 0),
      readonly("Bouclier Solidité", "shield", 0),
      bar("PV bouclier", "shield", 0, 0, { canPlayerEdit: true }),
      counter("Munitions", "ammo", 0, { canPlayerEdit: true }),
      counter("PP", "platinum", 0, {
        visibility: "private",
        canPlayerEdit: true,
      }),
      counter("PO", "gold", 0, {
        visibility: "private",
        canPlayerEdit: true,
      }),
      counter("PA", "silver", 0, {
        visibility: "private",
        canPlayerEdit: true,
      }),
      counter("PC", "copper", 0, {
        visibility: "private",
        canPlayerEdit: true,
      }),
      counter("Sort", "spell", 0, {
        visibility: "private",
        canPlayerEdit: true,
      }),
      counter("Point héroïsme", "hero-point", 1, { canPlayerEdit: true }),
    ],
  }),
  enemy: withTimestamp({
    id: "preset-enemy",
    label: "Ennemi",
    tokenType: "enemy",
    trackers: [
      bar("PV", "heart", 10, 10, {semanticRole:"hp"}),
      counter("PVT", "temp-heart", 0, {semanticRole:"tempHp"}),
      readonly("CA", "armor", 10, {semanticRole:"ac"}),
      counter("Sort", "spell", 0, { visibility: "gm" }),
    ],
  }),
  npc: withTimestamp({
    id: "preset-npc",
    label: "PNJ",
    tokenType: "npc",
    trackers: [
      bar("PV", "heart", 10, 10, {semanticRole:"hp"}),
      readonly("CA", "armor", 10, {semanticRole:"ac"}),
      counter("PVT", "temp-heart", 0, {semanticRole:"tempHp"}),
    ],
  }),
  mount: withTimestamp({
    id: "preset-mount",
    label: "Monture",
    tokenType: "mount",
    trackers: [
      bar("PV", "heart", 10, 10, {semanticRole:"hp"}),
      readonly("CA", "armor", 10, {semanticRole:"ac"}),
      counter("PVT", "temp-heart", 0, {semanticRole:"tempHp"}),
    ],
  }),
  object: withTimestamp({
    id: "preset-object",
    label: "Objet",
    tokenType: "object",
    trackers: [
      bar("PV", "heart", 10, 10, {semanticRole:"hp"}),
      readonly("Solidité", "shield", 0),
      toggle("État", "object", true),
    ],
  }),
  trap: withTimestamp({
    id: "preset-trap",
    label: "Piège",
    tokenType: "trap",
    trackers: [
      readonly("DD", "trap", 10),
      toggle("Actif", "toggle", true),
      counter("Charges", "counter", 0),
    ],
  }),
  familiar: withTimestamp({
    id: "preset-familiar",
    label: "Familier",
    tokenType: "familiar",
    trackers: [
      bar("PV", "heart", 10, 10, {semanticRole:"hp"}),
      readonly("CA", "armor", 10, {semanticRole:"ac"}),
      counter("PVT", "temp-heart", 0, {semanticRole:"tempHp"}),
    ],
  }),
  other: withTimestamp({
    id: "preset-other",
    label: "Autre",
    tokenType: "other",
    trackers: [
      bar("PV", "heart", 10, 10, {semanticRole:"hp"}),
      counter("Compteur", "counter", 0),
    ],
  }),
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isVisualType(value: unknown): value is StatTrackerVisualType {
  return (
    value === "icon" ||
    value === "bar" ||
    value === "counter" ||
    value === "readonly" ||
    value === "toggle"
  );
}

function isVisibility(value: unknown): value is StatTrackerVisibility {
  return value === "gm" || value === "private" || value === "public";
}

function isSkinId(value: unknown): value is StatTrackerSkinId {
  return (
    value === "neutral" ||
    value === "red" ||
    value === "blue" ||
    value === "purple" ||
    value === "gold" ||
    value === "green" ||
    value === "orange" ||
    value === "steel" ||
    value === "dark"
  );
}

function normalizePresetTrackerInput(value: unknown): StatTrackerInput | null {
  if (!isRecord(value)) {
    return null;
  }

  if (
    typeof value.name !== "string" ||
    !isVisualType(value.visualType) ||
    typeof value.iconId !== "string"
  ) {
    return null;
  }

  return {
    name: value.name,
    nameKey:normalizeTrackerNameKey(value.name,value.nameKey),
    visualType: value.visualType,
    semanticRole: normalizeTrackerRole(value.visualType,value.semanticRole),
    iconId: value.iconId,
    skinId: isSkinId(value.skinId) ? value.skinId : "neutral",
    ...normalizeTrackerNumbers({
      visualType: value.visualType,
      current: finiteOptional(value.current),
      max: finiteOptional(value.max),
      value: finiteOptional(value.value),
      enabled: typeof value.enabled === "boolean" ? value.enabled : undefined,
    }),
    visibility: isVisibility(value.visibility) ? value.visibility : "public",
    canPlayerEdit:
      typeof value.canPlayerEdit === "boolean" ? value.canPlayerEdit : false,
    showOnToken:
      typeof value.showOnToken === "boolean" ? value.showOnToken : false,
    showTitleOnToken: value.showTitleOnToken !== false,
    soundOnValueChange: value.soundOnValueChange !== false,
  };
}

function normalizePreset(
  tokenType: StatTokenType,
  value: unknown,
  fallback: StatTrackerPreset,
): StatTrackerPreset {
  if (!isRecord(value)) {
    return clonePreset(fallback);
  }

  const trackers = Array.isArray(value.trackers)
    ? value.trackers
        .map(normalizePresetTrackerInput)
        .filter((tracker): tracker is StatTrackerInput => Boolean(tracker))
        .map(tracker=>({...tracker,nameKey:tracker.nameKey??fallback.trackers.find(base=>base.name===tracker.name&&base.iconId===tracker.iconId&&base.visualType===tracker.visualType)?.nameKey}))
    : fallback.trackers.map(cloneTrackerInput);

  return {
    id: typeof value.id === "string" ? value.id : fallback.id,
    label:
      typeof value.label === "string" && value.label.trim()
        ? value.label.trim()
        : fallback.label,
    tokenType,
    trackers,
    createdAt:
      typeof value.createdAt === "string" ? value.createdAt : fallback.createdAt,
    updatedAt:
      typeof value.updatedAt === "string" ? value.updatedAt : fallback.updatedAt,
  };
}

export function createDefaultStatTrackerPresets(): StatTrackerPresetMap {
  return STAT_PRESET_TOKEN_TYPES.reduce((presets, tokenType) => {
    presets[tokenType] = clonePreset(DEFAULT_PRESETS[tokenType]);
    return presets;
  }, {} as StatTrackerPresetMap);
}

export function normalizeStatTrackerPresets(value: unknown): StatTrackerPresetMap {
  const defaults = createDefaultStatTrackerPresets();

  if (!isRecord(value)) {
    return defaults;
  }

  return STAT_PRESET_TOKEN_TYPES.reduce((presets, tokenType) => {
    presets[tokenType] = normalizePreset(
      tokenType,
      value[tokenType],
      defaults[tokenType],
    );

    return presets;
  }, {} as StatTrackerPresetMap);
}

export function getStatPresetForTokenType(
  tokenType: StatTokenType,
  presets: StatTrackerPresetMap = createDefaultStatTrackerPresets(),
): StatTrackerPreset {
  return presets[tokenType] ?? presets.other;
}

export function getStatPresetOptions(): Array<{
  value: StatTokenType;
  label: string;
}> {
  return STAT_PRESET_TOKEN_TYPES.map((tokenType) => ({
    value: tokenType,
    label: STAT_TOKEN_TYPE_LABELS[tokenType],
  }));
}

export function createTrackersFromPreset(
  tokenType: StatTokenType,
  presets: StatTrackerPresetMap = createDefaultStatTrackerPresets(),
): StatTrackerInput[] {
  return getStatPresetForTokenType(tokenType, presets).trackers.map(
    cloneTrackerInput,
  );
}

export function getMissingPresetTrackerInputs(
  tokenType: StatTokenType,
  existingTrackers: StatTracker[],
  presets: StatTrackerPresetMap = createDefaultStatTrackerPresets(),
): StatTrackerInput[] {
  const existingNames = new Set(
    existingTrackers.map((tracker) =>
      tracker.name.trim().toLocaleLowerCase(),
    ),
  );

  return createTrackersFromPreset(tokenType, presets).filter(
    (tracker) => !existingNames.has(tracker.name.trim().toLocaleLowerCase()),
  );
}

export function addTrackerToPreset(
  presets: StatTrackerPresetMap,
  tokenType: StatTokenType,
  tracker: StatTrackerInput,
): StatTrackerPresetMap {
  const preset = getStatPresetForTokenType(tokenType, presets);

  return {
    ...presets,
    [tokenType]: {
      ...preset,
      trackers: [...preset.trackers, cloneTrackerInput(tracker)],
      updatedAt: now(),
    },
  };
}

export function updateTrackerInPreset(
  presets: StatTrackerPresetMap, tokenType: StatTokenType, trackerIndex: number, input: StatTrackerInput,
): StatTrackerPresetMap {
  const preset = getStatPresetForTokenType(tokenType, presets);
  if (!Number.isInteger(trackerIndex) || trackerIndex < 0 || trackerIndex >= preset.trackers.length) return presets;
  const tracker = normalizePresetTrackerInput(input);
  if (!tracker) return presets;
  return {...presets, [tokenType]: {...preset, trackers: preset.trackers.map((old,index) => index === trackerIndex ? tracker : old), updatedAt: now()}};
}

export function removeTrackerFromPreset(
  presets: StatTrackerPresetMap,
  tokenType: StatTokenType,
  trackerIndex: number,
): StatTrackerPresetMap {
  const preset = getStatPresetForTokenType(tokenType, presets);

  return {
    ...presets,
    [tokenType]: {
      ...preset,
      trackers: preset.trackers.filter((_, index) => index !== trackerIndex),
      updatedAt: now(),
    },
  };
}

export function resetPresetForTokenType(
  presets: StatTrackerPresetMap,
  tokenType: StatTokenType,
): StatTrackerPresetMap {
  return {
    ...presets,
    [tokenType]: clonePreset(DEFAULT_PRESETS[tokenType]),
  };
}

export function resetAllStatPresets(): StatTrackerPresetMap {
  return createDefaultStatTrackerPresets();
}

// D&D 2014 templates are deliberately separate from PF2e's editable templates.
// Existing token trackers are never removed or reinterpreted when the room switches.
export function createDndStatTrackerPresets():StatTrackerPresetMap{
 const presets=createDefaultStatTrackerPresets();
 const pc=presets.pc;
 const privateEdit={visibility:"private" as const,canPlayerEdit:true,soundOnValueChange:false};
 const icon=(name:string,iconId:string):StatTrackerInput=>({name,nameKey:builtinTrackerNameKey(name),visualType:"icon",iconId,current:0,max:3,...privateEdit,showOnToken:false});
 pc.trackers=pc.trackers.filter(t=>!["Bouclier","Bouclier CA","Bouclier Solidité","PV bouclier","Sort","Point héroïsme"].includes(t.name));
 pc.trackers.push(
  counter("PE","resource_coin",0,privateEdit),
  toggle("Inspiration","arcane_star",false,privateEdit),
  toggle("Concentration","arcane_rune",false,privateEdit),
  bar("Dés de vie","body_bone",0,0,privateEdit),
  icon("JS contre la mort — réussites","body_heal_cross"),
  icon("JS contre la mort — échecs","body_skull"),
 );
 // Class-dependent spell slots are opt-in tracker resources; no fictitious
 // maximum or automatic rest recovery is assigned to every character.
 presets.enemy.trackers=presets.enemy.trackers.filter(t=>t.name!=="Sort");
 presets.object.trackers=presets.object.trackers.filter(t=>t.name!=="Solidité");
 presets.object.trackers.push(readonly("CA","body_armor",10,{semanticRole:"ac"}));
 return presets;
}
export function normalizeDndStatPresets(raw:unknown):StatTrackerPresetMap{
 const defaults=createDndStatTrackerPresets();
 if(!isRecord(raw))return defaults;
 return STAT_PRESET_TOKEN_TYPES.reduce((out,type)=>{
  out[type]=normalizePreset(type,raw[type],defaults[type]);return out;
 },{} as StatTrackerPresetMap);
}
export function presetsForSystem(state:Pick<StatTrackerState,"presets"|"dndPresets">,system:string):StatTrackerPresetMap{
 return system==="DND5E"?state.dndPresets??createDndStatTrackerPresets():state.presets;
}
export function withSystemPresets(state:StatTrackerState,system:string,presets:StatTrackerPresetMap):StatTrackerState{
 return system==="DND5E"?{...state,dndPresets:presets}:{...state,presets};
}
