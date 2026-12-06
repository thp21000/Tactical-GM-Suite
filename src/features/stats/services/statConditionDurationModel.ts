import {isCombatActive} from "../../initiative/services/initiativeEncounter.ts";
import type {InitiativeEncounterState} from "../../initiative/initiativeTypes";
import type {StatTokenCondition,StatTrackedToken} from "../statTypes";
import {reconcileDerivedConditionList} from "./statConditionDerivations.ts";
function now(): string {
  return new Date().toISOString();
}

function reconcileCondition(
  condition: StatTokenCondition,
  encounter: InitiativeEncounterState,
  participant: boolean,
): StatTokenCondition | null {
  if (!isCombatActive(encounter)) {
    if ((condition.durationType==="encounter"||condition.durationType==="rounds")&&condition.initiativeEncounterId===encounter.id)return null;
    return condition;
  }
  if (condition.durationType === "encounter") {
    if (
      condition.initiativeEncounterId &&
      condition.initiativeEncounterId !== encounter.id
    ) {
      return null;
    }

    if (!condition.initiativeEncounterId && participant) {
      return {
        ...condition,
        initiativeEncounterId: encounter.id,
        updatedAt: now(),
      };
    }

    return condition;
  }

  if (condition.durationType !== "rounds") {
    return condition;
  }

  if (
    condition.initiativeEncounterId &&
    condition.initiativeEncounterId !== encounter.id
  ) {
    return null;
  }

  const storedRemaining = Math.max(
    1,
    Math.floor(condition.remainingRounds ?? condition.durationValue ?? 1),
  );

  if (
    !condition.initiativeEncounterId ||
    typeof condition.initiativeExpiresAtRound !== "number"
  ) {
    if (!participant) {
      return condition;
    }

    return {
      ...condition,
      initiativeEncounterId: encounter.id,
      initiativeStartRound: encounter.round,
      initiativeExpiresAtRound: encounter.round + storedRemaining,
      remainingRounds: storedRemaining,
      durationValue: storedRemaining,
      updatedAt: now(),
    };
  }

  const remainingRounds = Math.max(
    0,
    condition.initiativeExpiresAtRound - encounter.round,
  );

  if (remainingRounds <= 0) {
    return null;
  }

  if (condition.remainingRounds === remainingRounds) {
    return condition;
  }

  return {
    ...condition,
    remainingRounds,
    updatedAt: now(),
  };
}

export function reconcileTokenConditionsForEncounter(
  token: StatTrackedToken,
  encounter: InitiativeEncounterState,
  participant: boolean,
): StatTrackedToken | null {
  let changed = false;
  const conditions: StatTokenCondition[] = [];

  for (const condition of token.conditions) {
    const next = reconcileCondition(condition, encounter, participant);
    if (!next) {
      changed = true;
      continue;
    }
    if (next !== condition) {
      changed = true;
    }
    conditions.push(next);
  }

  const reconciledConditions = reconcileDerivedConditionList(conditions);
  if (reconciledConditions !== conditions) changed = true;
  if (!changed) return null;

  return {
    ...token,
    conditions: reconciledConditions,
    updatedAt: now(),
  };
}

