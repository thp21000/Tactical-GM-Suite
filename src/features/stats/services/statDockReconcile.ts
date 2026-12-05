import type { Item } from "@owlbear-rodeo/sdk";
import type { StatTrackedToken } from "../statTypes";

// Pure reconciliation. IDs include visual content; unchanged elements need no SDK write.
export function dockItemId(logical: string, visual: unknown): string {
  const value = JSON.stringify(visual);
  let a = 2166136261, b = 5381;
  for (let i = 0; i < value.length; i++) {
    a = Math.imul(a ^ value.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ value.charCodeAt(i);
  }
  return logical + "-dock1-" + (a >>> 0).toString(36) + "-" + (b >>> 0).toString(36);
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
    if (typeof value.message === "string") return value.message;
    try { return JSON.stringify(error).slice(0, 500); } catch { /* circular SDK error */ }
  }
  return "Erreur Owlbear non détaillée";
}

// Only scene-visible tracker fields affect the visual; condition changes and
// edit permission changes cannot trigger a dock rebuild by themselves.
export function dockTrackerSignature(token: StatTrackedToken): string {
  return JSON.stringify([token.id, token.name, token.isTracked !== false,
    token.trackers.filter(t => t.showOnToken).map(t => [
      t.id, t.name, t.visualType, t.iconId, t.current, t.max, t.value, t.enabled, t.visibility,
    ])]);
}
export function dockGeometrySignature(item: Pick<Item, "scale" | "rotation" | "visible">): string {
  return JSON.stringify([item.scale.x, item.scale.y, item.rotation, item.visible]);
}
