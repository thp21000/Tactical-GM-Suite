import { DEFAULT_ENCOUNTER_NAME } from "../initiativeConstants.ts";
import type {
  InitiativeEncounterState,
  InitiativeParticipant,
  InitiativeParticipantInput,
} from "../initiativeTypes";

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }

  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function createEmptyEncounter(): InitiativeEncounterState {
  const now = new Date().toISOString();

  return {
    id: createId("encounter"),
    name: DEFAULT_ENCOUNTER_NAME,
    round: 1,
    currentTurnIndex: 0,
    hasStarted: false,
    combatActive: false,
    participants: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function createParticipant(
  input: InitiativeParticipantInput,
): InitiativeParticipant {
  const now = new Date().toISOString();

  return {
    id: createId("participant"),
    sourceItemId: input.sourceItemId,
    name: input.name.trim() || "Token",
    type: input.type,
    initiative: input.initiative,
    tieBreaker: input.tieBreaker,
    ...(input.dndTieOrder!==undefined?{dndTieOrder:input.dndTieOrder}:{}),
    ...(input.dndZeroPolicy!==undefined?{dndZeroPolicy:input.dndZeroPolicy}:{}),
    groupId: input.groupId,
    groupName: input.groupName,
    isActive: input.isActive!==false,
    isDefeated: false,
    isHiddenFromPlayers: input.isHiddenFromPlayers===true,
    conditions: input.conditions,
    notes: input.notes?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };
}

export function touchEncounter(
  encounter: InitiativeEncounterState,
): InitiativeEncounterState {
  return { ...encounter, updatedAt: new Date().toISOString() };
}

export function clampTurnIndex(encounter: InitiativeEncounterState): number {
  if (encounter.participants.length === 0) {
    return 0;
  }

  return Math.min(encounter.currentTurnIndex, encounter.participants.length - 1);
}
