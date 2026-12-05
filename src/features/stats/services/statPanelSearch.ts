import type { StatDisplayGroup, StatTrackedToken } from "../statTypes";

// Search only the already permission-filtered control view.
export function normalizeStatSearch(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase().trim();
}
export function formatStatAssignment(name?: string, id?: string): string {
  return name?.trim() || (id?.trim() ? "Joueur assigné" : "MJ");
}

export function statAssignmentLabel(
  token: Pick<StatTrackedToken, "sourceItemId" | "assignedPlayerName" | "assignedPlayerId">,
  labels: ReadonlyMap<string, string> = new Map(),
): string {
  const actual = token.sourceItemId ? labels.get(token.sourceItemId) : undefined;
  return actual ?? formatStatAssignment(token.assignedPlayerName, token.assignedPlayerId);
}

export function searchStatGroups(groups: StatDisplayGroup[], query: string, labels?: ReadonlyMap<string, string>): StatDisplayGroup[] {
  const words = normalizeStatSearch(query).split(/\s+/).filter(Boolean);
  if (!words.length) return groups;
  return groups.flatMap(group => {
    const tokens = group.tokens.filter(token => {
      const text = normalizeStatSearch([group.name, token.name, statAssignmentLabel(token, labels)].join(" "));
      return words.every(word => text.includes(word));
    });
    return tokens.length ? [{...group, tokens}] : [];
  });
}
