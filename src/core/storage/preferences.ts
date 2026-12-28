import {
  isGameSystemPreference,
  isLanguagePreference,
  type GameSystemPreference,
  type LanguagePreference,
} from "../config/appOptions.ts";
import { STORAGE_KEYS } from "../constants/ids.ts";
import {
  createDefaultModuleStates,
  normalizeModuleStates,
  type ModuleStateMap,
} from "../modules/moduleState.ts";
import { removeItem, writeJson } from "./localStorage.ts";

export type ThemePreference = "dark";
export type { GameSystemPreference, LanguagePreference };

export type Preferences = {
  theme: ThemePreference;
  language: LanguagePreference;
  gameSystem: GameSystemPreference;
  moduleStates: ModuleStateMap;
};

export const defaultPreferences: Preferences = {
  theme: "dark",
  language: "fr",
  gameSystem: "PF2E",
  moduleStates: createDefaultModuleStates(),
};

function normalizePreferences(raw: string | null): Preferences {
  let stored: Partial<Preferences> & {moduleSchemaVersion?:number} = {};
  try {
    const value: unknown = raw ? JSON.parse(raw) : null;
    if (value && typeof value === "object" && !Array.isArray(value)) stored = value as typeof stored;
  } catch { /* unreadable data uses the existing defaults */ }

  return {
    theme: "dark",
    language: isLanguagePreference(stored.language) ? stored.language : "fr",
    gameSystem: isGameSystemPreference(stored.gameSystem)
      ? stored.gameSystem
      : "PF2E",
    moduleStates: normalizeModuleStates(stored.moduleSchemaVersion===3?stored.moduleStates:stored.moduleSchemaVersion===2?{...stored.moduleStates,"loot-table":true}:{...stored.moduleStates,calendar:true,"loot-table":true}),
  };
}

// Check the actual serialized value on every read: writes from this or another
// iframe and imports remain immediately visible, without depending on events.
export function createPreferencesReader(readRaw: () => string | null): () => Preferences {
  let previous: string | null | undefined;
  let cached: Preferences | undefined;
  return () => {
    let raw: string | null;
    try { raw = readRaw(); } catch { raw = null; }
    if (!cached || raw !== previous) {
      cached = normalizePreferences(raw);
      previous = raw;
    }
    // Preserve the existing fresh, mutable return contract for every caller.
    return { ...cached, moduleStates: { ...cached.moduleStates } };
  };
}

export const readPreferences = createPreferencesReader(() =>
  typeof window === "undefined" ? null : window.localStorage.getItem(STORAGE_KEYS.PREFERENCES)
);

export function savePreferences(preferences: Preferences): boolean {
  return writeJson(STORAGE_KEYS.PREFERENCES, {
    ...preferences,
    moduleSchemaVersion:3,
    moduleStates: normalizeModuleStates(preferences.moduleStates),
  });
}

export function resetPreferences(): Preferences {
  removeItem(STORAGE_KEYS.PREFERENCES);
  removeItem(STORAGE_KEYS.MODULE_STATES);
  return defaultPreferences;
}
