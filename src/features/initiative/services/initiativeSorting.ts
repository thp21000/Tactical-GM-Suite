import type { InitiativeParticipant } from "../initiativeTypes";

export function sortParticipantsByInitiative(
  participants: InitiativeParticipant[],
): InitiativeParticipant[] {
  return [...participants].sort((left, right) => {
    if (right.initiative !== left.initiative) {
      return right.initiative - left.initiative;
    }

    // Equal scores use the existing alphabetical fallback, not a secondary score.
    return left.name.localeCompare(right.name, "fr", { sensitivity: "base" });
  });
}
