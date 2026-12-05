import type { StatTokenType } from "../statTypes";

export const SOUND_TOKEN_TYPES = ["pc", "mount", "familiar", "npc", "enemy", "object", "trap", "other"] as const satisfies readonly StatTokenType[];
export type TokenSoundPolicy = Record<StatTokenType, boolean>;
export const DEFAULT_TOKEN_SOUND_POLICY: Readonly<TokenSoundPolicy> = Object.freeze({
  pc: true, mount: true, familiar: true,
  npc: false, enemy: false, object: false, trap: false, other: false,
});

export function normalizeTokenSoundPolicy(value: unknown): TokenSoundPolicy {
  const input = typeof value === "object" && value !== null ? value as Record<string, unknown> : {};
  const result = {...DEFAULT_TOKEN_SOUND_POLICY};
  for (const type of SOUND_TOKEN_TYPES) {
    if (typeof input[type] === "boolean") result[type] = input[type] as boolean;
  }
  return result;
}

export function mergeTokenSoundPolicy(current: TokenSoundPolicy, patch?: Partial<TokenSoundPolicy>): TokenSoundPolicy {
  return normalizeTokenSoundPolicy({...current,...patch});
}

// Stable signature: metadata property order must not trigger extra updates.
export function tokenSoundPolicySignature(policy: TokenSoundPolicy): string {
  return SOUND_TOKEN_TYPES.map(type=>policy[type] ? "1" : "0").join("");
}
