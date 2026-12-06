import {compactStatRoomSettings} from "./statRoomCompaction";
import {subscribeRoomMetadata} from "../../../core/obr/sdkEvents";
import {readRoomMetadata,updateRoomMetadata} from "../../../core/obr/roomGateway";
import OBR from "@owlbear-rodeo/sdk";
import { DEFAULT_TOKEN_NAME_SETTINGS, normalizeTokenNameSettings, tokenNameSettingsSignature, type TokenNameSettings } from "./statTokenNameSettings";
import { DEFAULT_TOKEN_SOUND_POLICY, normalizeTokenSoundPolicy, mergeTokenSoundPolicy, tokenSoundPolicySignature, type TokenSoundPolicy } from "./statTokenSoundSettings";
import { EXTENSION_ID } from "../../../core/constants/ids";

export const STAT_ROOM_SETTINGS_METADATA_KEY = `${EXTENSION_ID}/stats-room-settings`;
export const STAT_ROOM_SETTINGS_VERSION = 2;

export type StatTokenDockPosition = "top" | "bottom";

export type StatRoomSettings = TokenNameSettings & {
  version: typeof STAT_ROOM_SETTINGS_VERSION;
  allowPlayerConditions: boolean;
  tokenStatsPosition: StatTokenDockPosition;
  soundByTokenType: TokenSoundPolicy;
};

export type StatRoomSettingsPatch = Partial<Omit<StatRoomSettings, "version" | "soundByTokenType">> & { soundByTokenType?: Partial<TokenSoundPolicy> };

export const DEFAULT_STAT_ROOM_SETTINGS: StatRoomSettings = {
  version: STAT_ROOM_SETTINGS_VERSION,
  allowPlayerConditions: false,
  tokenStatsPosition: "top",
  ...DEFAULT_TOKEN_NAME_SETTINGS,
  soundByTokenType: {...DEFAULT_TOKEN_SOUND_POLICY},
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function normalizeTokenStatsPosition(value: unknown): StatTokenDockPosition {
  return value === "bottom" ? "bottom" : "top";
}

export function readStatRoomSettings(
  metadata: Record<string, unknown> | undefined,
): StatRoomSettings {
  const value = metadata?.[STAT_ROOM_SETTINGS_METADATA_KEY];
  if (!isRecord(value)) return DEFAULT_STAT_ROOM_SETTINGS;

  // V1 ne contenait que allowPlayerConditions. On la lit sans migration
  // destructive et on ajoute simplement la position par défaut du Stat Dock.
  return {
    version: STAT_ROOM_SETTINGS_VERSION,
    allowPlayerConditions: value.allowPlayerConditions === true,
    tokenStatsPosition: normalizeTokenStatsPosition(value.tokenStatsPosition),
    ...normalizeTokenNameSettings(value),
    soundByTokenType: normalizeTokenSoundPolicy(value.soundByTokenType),
  };
}

export async function getStatRoomSettings(): Promise<StatRoomSettings> {
  if (!OBR.isAvailable) return DEFAULT_STAT_ROOM_SETTINGS;
  const metadata = await readRoomMetadata();
  return readStatRoomSettings(metadata);
}

export async function setStatRoomSettings(
  patch: StatRoomSettingsPatch,
): Promise<StatRoomSettings> {
  if (!OBR.isAvailable) return { ...DEFAULT_STAT_ROOM_SETTINGS, ...patch, ...normalizeTokenNameSettings({...DEFAULT_STAT_ROOM_SETTINGS,...patch}), soundByTokenType: mergeTokenSoundPolicy(DEFAULT_STAT_ROOM_SETTINGS.soundByTokenType,patch.soundByTokenType) };

  if ((await OBR.player.getRole()) !== "GM") {
    throw new Error("Only the GM can update Stats room settings.");
  }

  let next:StatRoomSettings=DEFAULT_STAT_ROOM_SETTINGS;
  await updateRoomMetadata(metadata=>{
  const current=readStatRoomSettings(metadata);
  next = {
    ...current,
    ...patch,
    ...normalizeTokenNameSettings({...current,...patch}),
    soundByTokenType: mergeTokenSoundPolicy(current.soundByTokenType,patch.soundByTokenType),
    version: STAT_ROOM_SETTINGS_VERSION,
  };

  return {[STAT_ROOM_SETTINGS_METADATA_KEY]:compactStatRoomSettings(next)};
  });

  return next;
}

/**
 * Les métadonnées room sont partagées avec tous les modules. On ne propage
 * donc que les changements réels des réglages Stats qui nous concernent.
 */
export function subscribeToStatRoomSettings(
  listener: (settings: StatRoomSettings) => void,
): () => void {
  if (!OBR.isAvailable) return () => undefined;

  let previousSignature: string | undefined;
  return subscribeRoomMetadata((metadata) => {
    const next = readStatRoomSettings(metadata);
    const signature = `${next.allowPlayerConditions ? 1 : 0}:${tokenNameSettingsSignature(next)}:${tokenSoundPolicySignature(next.soundByTokenType)}`;
    if (signature === previousSignature) return;
    previousSignature = signature;
    listener(next);
  });
}
