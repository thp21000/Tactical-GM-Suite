export const EXTENSION_ID = "fr.quentin.tactical-gm-suite";

export const MODULE_IDS = {
  CORE: "core-dashboard",
  INITIATIVE: "initiative-tracker",
  RANGE: "range-movement-attack",
  STATS: "stat-tracker",
  CALENDAR: "calendar",
  LOOT_TABLE: "loot-table",
  BOSS: "boss",
  TAVERN: "tavern",
  ENVIRONMENT: "environment",
  VISION: "vision-lighting",
} as const;

export const STORAGE_KEYS = {
  PREFERENCES: `${EXTENSION_ID}/preferences`,
  MODULE_STATES: `${EXTENSION_ID}/module-states`,
  INITIATIVE_FALLBACK_STATE: `${EXTENSION_ID}/initiative-fallback-state`,
  RANGE_PREFERENCES: `${EXTENSION_ID}/range-preferences`,
  STAT_TRACKER_STATE: `${EXTENSION_ID}/stat-tracker-state`,
} as const;

export const ROOM_METADATA_KEYS = {
  CORE_STATE: `${EXTENSION_ID}/core-state`,
  INITIATIVE_STATE: `${EXTENSION_ID}/initiative-state`,
  RANGE_STATE: `${EXTENSION_ID}/range-state`,
  STAT_TRACKER_STATE: `${EXTENSION_ID}/stat-tracker-state`,
} as const;

// Encounter state belongs to the loaded scene, not the room. Keep the old
// room key above for backwards-compatible migration of legacy saves.
export const SCENE_METADATA_KEYS = {
  INITIATIVE_STATE: `${EXTENSION_ID}/initiative-state`,
} as const;
