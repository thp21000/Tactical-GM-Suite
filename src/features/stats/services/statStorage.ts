import {readRoomMetadata,writeRoomMetadata} from "../../../core/obr/roomGateway";
import {shouldPublishStats} from "./statSyncPolicy";
import {normalizeTrackerRole} from "./statTrackerRoles";
import OBR, { type Metadata } from "@owlbear-rodeo/sdk";
import { ROOM_METADATA_KEYS, STORAGE_KEYS } from "../../../core/constants/ids";
import { isObrReady } from "../../../core/obr/obrReady";
import { readJson, removeItem, writeJson } from "../../../core/storage/localStorage";
import type { StatTrackedToken, StatTrackerState } from "../statTypes";
import { normalizeTokenConditions } from "./statConditionStorage";
import { normalizeDndStatPresets,normalizeStatTrackerPresets } from "./statPresets";
import { normalizeTrackerNumbers } from "./statTrackerNumbers";
import { createTracker } from "./statTrackers";
import {
  createEmptyStatTrackerState,
  createTrackedToken,
  normalizeTokenType,
} from "./statTokens";

type StatMetadata = Metadata & {
  [ROOM_METADATA_KEYS.STAT_TRACKER_STATE]?: unknown;
};

type LegacyResource = {
  id?: string;
  name?: string;
  current?: number;
  max?: number;
};

type LegacyEntity = {
  id?: string;
  sourceItemId?: string;
  name?: string;
  type?: string;
  armorClass?: number;
  maxHp?: number;
  currentHp?: number;
  tempHp?: number;
  conditions?: unknown[];
  resources?: LegacyResource[];
  notes?: string;
  isHiddenFromPlayers?: boolean;
  assignedPlayerId?: string;
  assignedPlayerName?: string;
  playerId?: string;
  playerName?: string;
  createdAt?: string;
  updatedAt?: string;
};

type LegacyState = {
  id?: string;
  entities?: LegacyEntity[];
  createdAt?: string;
  updatedAt?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function cleanOptionalText(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function isV21State(value: unknown): value is StatTrackerState {
  return isRecord(value) && Array.isArray(value.tokens) && Array.isArray(value.groups);
}

function removeLegacyTrackerSkin<T extends { skinId?: unknown }>(tracker: T): T {
  const copy = { ...tracker };
  delete copy.skinId;
  return copy;
}

function prepareTokenForRoomStorage(token: StatTrackedToken): StatTrackedToken {
  const copy = {
    ...token,
    trackers: token.trackers.map(removeLegacyTrackerSkin),
  };
  delete copy.isItemMetadataSynced;
  return copy;
}

function prepareStateForRoomStorage(state: StatTrackerState): StatTrackerState {
  const tokens = state.tokens
    .filter((token) => !token.sourceItemId || token.isItemMetadataSynced !== true)
    .map(prepareTokenForRoomStorage);

  const knownTokenIds = new Set(state.tokens.map((token) => token.id));
  const groups = state.groups
    .map((group) => {
      const tokenIds = group.tokenIds.filter((tokenId) => knownTokenIds.has(tokenId));
      return {
        ...group,
        tokenIds,
        primaryTokenId:
          group.primaryTokenId && tokenIds.includes(group.primaryTokenId)
            ? group.primaryTokenId
            : undefined,
      };
    })
    .filter((group) => group.tokenIds.length > 0);

  return {
    ...state,
    tokens,
    groups,
    selectedTokenId:
      state.selectedTokenId && knownTokenIds.has(state.selectedTokenId)
        ? state.selectedTokenId
        : undefined,
  };
}

function migrateLegacyEntity(entity: LegacyEntity) {
  const token = createTrackedToken({
    sourceItemId: entity.sourceItemId,
    name: entity.name || "Token",
    tokenType: normalizeTokenType(entity.type),
    assignedPlayerId: entity.assignedPlayerId ?? entity.playerId,
    assignedPlayerName: entity.assignedPlayerName ?? entity.playerName,
    notes: entity.notes,
    isHiddenFromPlayers: entity.isHiddenFromPlayers ?? false,
  });

  const trackers = [];

  if (typeof entity.currentHp === "number" || typeof entity.maxHp === "number") {
    trackers.push(
      createTracker({
        name: "PV",
        semanticRole:"hp",
        visualType: "bar",
        iconId: "heart",
        current: entity.currentHp ?? entity.maxHp ?? 0,
        max: entity.maxHp ?? entity.currentHp ?? 0,
        visibility: "gm",
      }),
    );
  }

  if (typeof entity.tempHp === "number" && entity.tempHp > 0) {
    trackers.push(
      createTracker({
        name: "PVT",
        semanticRole:"tempHp",
        visualType: "counter",
        iconId: "temp-heart",
        value: entity.tempHp,
        visibility: "gm",
      }),
    );
  }

  if (typeof entity.armorClass === "number") {
    trackers.push(
      createTracker({
        name: "CA",
        semanticRole:"ac",
        visualType: "readonly",
        iconId: "armor",
        value: entity.armorClass,
        visibility: "gm",
      }),
    );
  }

  for (const resource of entity.resources ?? []) {
    const max = typeof resource.max === "number" ? resource.max : undefined;
    const current = typeof resource.current === "number" ? resource.current : max ?? 0;
    trackers.push(
      createTracker({
        name: resource.name || "Ressource",
        visualType: max && max > 1 ? "bar" : "counter",
        iconId: "counter",
        current,
        max,
        value: current,
        visibility: "gm",
      }),
    );
  }

  return {
    ...token,
    trackers,
    conditions: normalizeTokenConditions(entity.conditions),
    isItemMetadataSynced: entity.sourceItemId ? false : undefined,
    createdAt: entity.createdAt ?? token.createdAt,
    updatedAt: entity.updatedAt ?? token.updatedAt,
  };
}

export function normalizeStatTrackerState(value: unknown): StatTrackerState {
  if (isV21State(value)) {
    const fallback = createEmptyStatTrackerState();
    return {
      id: typeof value.id === "string" ? value.id : fallback.id,
      tokens: value.tokens.map((token) => ({
        ...token,
        assignedPlayerId: cleanOptionalText(token.assignedPlayerId),
        assignedPlayerName: cleanOptionalText(token.assignedPlayerName),
        trackers: Array.isArray(token.trackers)
          ? token.trackers.map(tracker => ({ ...removeLegacyTrackerSkin(tracker), ...normalizeTrackerNumbers(tracker), semanticRole:normalizeTrackerRole(tracker.visualType,tracker.semanticRole), showTitleOnToken: tracker.showTitleOnToken !== false, soundOnValueChange: tracker.soundOnValueChange !== false }))
          : [],
        conditions: normalizeTokenConditions(
          (token as { conditions?: unknown }).conditions,
        ),
        isTracked: token.isTracked !== false,
        isItemMetadataSynced: token.sourceItemId ? false : undefined,
      })),
      groups: value.groups,
      presets: normalizeStatTrackerPresets(isRecord(value) ? value.presets : undefined),
      ...(value.dndPresets?{dndPresets:normalizeDndStatPresets(value.dndPresets)}:{}),
      selectedTokenId: value.selectedTokenId,
      createdAt:
        typeof value.createdAt === "string" ? value.createdAt : fallback.createdAt,
      updatedAt:
        typeof value.updatedAt === "string" ? value.updatedAt : fallback.updatedAt,
    };
  }

  if (isRecord(value) && Array.isArray((value as LegacyState).entities)) {
    const legacy = value as LegacyState;
    const fallback = createEmptyStatTrackerState();
    return {
      ...fallback,
      id: legacy.id ?? fallback.id,
      tokens: (legacy.entities ?? []).map(migrateLegacyEntity),
      groups: [],
      createdAt: legacy.createdAt ?? fallback.createdAt,
      updatedAt: new Date().toISOString(),
    };
  }

  return createEmptyStatTrackerState();
}

function readStateFromMetadata(metadata: Metadata): StatTrackerState | null {
  const state = (metadata as StatMetadata)[ROOM_METADATA_KEYS.STAT_TRACKER_STATE];
  return state ? normalizeStatTrackerState(state) : null;
}

export async function readStatTrackerState(): Promise<StatTrackerState> {
  if (isObrReady()) {
    const metadata = await readRoomMetadata();
    return readStateFromMetadata(metadata) ?? createEmptyStatTrackerState();
  }

  return normalizeStatTrackerState(
    readJson<unknown>(STORAGE_KEYS.STAT_TRACKER_STATE, createEmptyStatTrackerState()),
  );
}

let roomWrites:Promise<void>=Promise.resolve();
export async function writeStatTrackerState(state: StatTrackerState): Promise<void> {
  if (isObrReady()) {
    const next=JSON.parse(JSON.stringify(prepareStateForRoomStorage(state)));
    const work=async()=>{
      if(!isObrReady()||await OBR.player.getRole()!=="GM")return;
      const metadata=await readRoomMetadata();
      if(!shouldPublishStats(metadata[ROOM_METADATA_KEYS.STAT_TRACKER_STATE],next))return;
      await writeRoomMetadata({[ROOM_METADATA_KEYS.STAT_TRACKER_STATE]:next});
    };
    const result=roomWrites.catch(()=>undefined).then(work);
    roomWrites=result;
    return result;
  }
  writeJson(STORAGE_KEYS.STAT_TRACKER_STATE, state);
}

export async function resetStatTrackerState(): Promise<StatTrackerState> {
  const state = createEmptyStatTrackerState();
  if (isObrReady()) {
    if(await OBR.player.getRole()!=="GM")throw Error("GM only");
    await roomWrites.catch(()=>undefined);
    await writeRoomMetadata({ [ROOM_METADATA_KEYS.STAT_TRACKER_STATE]: state });
    return state;
  }
  removeItem(STORAGE_KEYS.STAT_TRACKER_STATE);
  writeJson(STORAGE_KEYS.STAT_TRACKER_STATE, state);
  return state;
}

export function subscribeToStatTrackerState(
  onChange: (state: StatTrackerState) => void,
): () => void {
  if (!isObrReady()) return () => undefined;
  let previous: string | undefined;
  return OBR.room.onMetadataChange((metadata) => {
    const raw = (metadata as StatMetadata)[ROOM_METADATA_KEYS.STAT_TRACKER_STATE];
    const signature = JSON.stringify(raw);
    if (signature === previous) return;
    previous = signature;
    const state = readStateFromMetadata(metadata);
    if (state) onChange(state);
  });
}
