import type { Item } from "@owlbear-rodeo/sdk";
import type { StatTrackedToken } from "../statTypes";

// Keep the full logical identifier in metadata, not in the SDK item ID.
// Owlbear validates item IDs against a 128-character maximum.
export const DOCK_ITEM_ID_MAX_LENGTH = 128;

function fingerprint(value: string): string {
  let a = 2166136261, b = 5381;
  for (let i = 0; i < value.length; i++) {
    a = Math.imul(a ^ value.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ value.charCodeAt(i);
  }
  return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0");
}

// Separate fingerprints for logical identity and visual content preserve
// deterministic reconciliation without truncating potentially distinct IDs.
export function dockItemId(logical: string, visual: unknown): string {
  return "tactical-gm-stats-dock2-" + fingerprint(logical) + "-" +
    fingerprint(JSON.stringify(visual) ?? "undefined");
}

export function planDockChanges<T extends {id: string}>(existing: T[], desired: T[], element: (item: T) => string) {
  const existingIds = new Set(existing.map(item => item.id));
  const desiredIds = new Set(desired.map(item => item.id));
  const desiredElements = new Set(desired.map(element));
  const add = desired.filter(item => !existingIds.has(item.id));
  const removed: string[] = [], replaced: string[] = [];
  for (const item of existing) {
    if (desiredIds.has(item.id)) continue;
    (desiredElements.has(element(item)) ? replaced : removed).push(item.id);
  }
  return {add, removed, replaced};
}

export function describeDockError(error: unknown): string {
  if (error instanceof Error) return error.message || error.name;
  if (typeof error === "string") return error;
  if (error && typeof error === "object") {
    const value = error as Record<string, unknown>;
    // SDK validation failures often wrap the useful message several levels
    // inside error.details[].context.details[]. Prefer the deepest detail.
    const seen = new Set<object>();
    function detail(input: unknown, depth = 0): string | undefined {
      if (!input || typeof input !== "object" || depth > 12 || seen.has(input)) return undefined;
      seen.add(input);
      const entry = input as Record<string, unknown>;
      for (const child of [entry.error, entry.details, entry.context]) {
        if (Array.isArray(child)) {
          for (const item of child) {
            const message = detail(item, depth + 1);
            if (message) return message;
          }
        } else {
          const message = detail(child, depth + 1);
          if (message) return message;
        }
      }
      return typeof entry.message === "string" ? entry.message : undefined;
    }
    const message = detail(value);
    if (message) return message;
    try { return JSON.stringify(error).slice(0, 500); } catch { /* circular SDK error */ }
  }
  return "Erreur Owlbear non détaillée";
}

// Only scene-visible tracker fields affect the visual; condition changes and
// edit permission changes cannot trigger a dock rebuild by themselves.
export function dockTrackerSignature(token: StatTrackedToken): string {
  return JSON.stringify([token.id, token.name, token.isTracked !== false, token.showNameOnToken === true, token.isHiddenFromPlayers === true,
    token.trackers.filter(t => t.showOnToken).map(t => [
      t.id, t.name, t.visualType, t.iconId, t.current, t.max, t.value, t.enabled, t.visibility, t.showTitleOnToken !== false,
    ])]);
}
export function dockGeometrySignature(item: Pick<Item, "scale" | "rotation" | "visible">): string {
  return JSON.stringify([item.scale.x, item.scale.y, item.rotation, item.visible]);
}
