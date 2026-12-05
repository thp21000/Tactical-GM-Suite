import type { StatDisplayGroup } from "../statTypes";

// Search only the already permission-filtered control view.
export function normalizeStatSearch(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase().trim();
}
export function searchStatGroups(groups: StatDisplayGroup[], query: string): StatDisplayGroup[] {
  const words = normalizeStatSearch(query).split(/\s+/).filter(Boolean);
  if (!words.length) return groups;
  return groups.flatMap(group => {
    const tokens = group.tokens.filter(token => {
      const text = normalizeStatSearch([group.name, token.name, token.assignedPlayerName ?? ""].join(" "));
      return words.every(word => text.includes(word));
    });
    return tokens.length ? [{...group, tokens}] : [];
  });
}
