import {normalizeTrackerNameKey} from "./statPresetNames";
import {normalizeTrackerRole} from "./statTrackerRoles";
import type { StatTracker, StatTrackerInput } from "../statTypes";
import { normalizeTrackerIconId } from "./statTrackerIcons";
import { boundedCurrent, finiteNumber, finiteOptional, normalizeIconMax, normalizeTrackerNumbers } from "./statTrackerNumbers";

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
function now(): string { return new Date().toISOString(); }

export function createTracker(input: StatTrackerInput): StatTracker {
  const timestamp = now();
  return {
    id: createId("tracker"),
    name: input.name.trim() || "Tracker",
    nameKey:normalizeTrackerNameKey(input.name,input.nameKey),
    visualType: input.visualType,
    semanticRole: normalizeTrackerRole(input.visualType,input.semanticRole),
    iconId: normalizeTrackerIconId(input.iconId),
    ...normalizeTrackerNumbers(input),
    visibility: input.visibility ?? "gm",
    canPlayerEdit: input.canPlayerEdit ?? false,
    showOnToken: input.showOnToken ?? false,
    showTitleOnToken: input.showTitleOnToken !== false,
    soundOnValueChange: input.soundOnValueChange !== false,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function updateTracker(tracker: StatTracker, patch: Partial<StatTrackerInput>): StatTracker {
  const visualType = patch.visualType ?? tracker.visualType;
  const next: StatTracker = {
    ...tracker,
    ...patch,
    name: patch.name !== undefined ? patch.name.trim() || "Tracker" : tracker.name,
    nameKey:normalizeTrackerNameKey(patch.name?.trim()??tracker.name,patch.nameKey??tracker.nameKey),
    visualType,
    semanticRole: normalizeTrackerRole(visualType,patch.semanticRole??tracker.semanticRole),
    iconId: normalizeTrackerIconId(patch.iconId ?? tracker.iconId),
    ...normalizeTrackerNumbers({
      visualType,
      current: finiteOptional(patch.current) ?? finiteOptional(tracker.current),
      max: finiteOptional(patch.max) ?? finiteOptional(tracker.max),
      value: finiteOptional(patch.value) ?? finiteOptional(tracker.value) ??
        (visualType === "readonly" ? 0 : undefined),
      enabled: patch.enabled ?? tracker.enabled,
    }),
    visibility: patch.visibility ?? tracker.visibility,
    canPlayerEdit: patch.canPlayerEdit ?? tracker.canPlayerEdit,
    showOnToken: patch.showOnToken ?? tracker.showOnToken,
    showTitleOnToken: patch.showTitleOnToken ?? (tracker.showTitleOnToken !== false),
    soundOnValueChange: patch.soundOnValueChange ?? (tracker.soundOnValueChange !== false),
    updatedAt: now(),
  };
  delete next.skinId;
  return next;
}

export function canQuickModifyTracker(tracker: StatTracker): boolean {
  return tracker.visualType === "bar" || tracker.visualType === "counter" || tracker.visualType === "readonly" || tracker.visualType === "icon";
}

export function changeTrackerValue(tracker: StatTracker, delta: number): StatTracker {
  if (!Number.isFinite(delta)) return tracker;
  if (tracker.visualType === "toggle") return delta === 0 ? toggleTracker(tracker) : tracker;
  const base = tracker.visualType === "bar" || tracker.visualType === "icon"
    ? finiteNumber(tracker.current) : finiteNumber(tracker.value ?? tracker.current);
  return setTrackerValue(tracker, base + delta);
}

export function setTrackerValue(tracker: StatTracker, value: number): StatTracker {
  if (!Number.isFinite(value)) return tracker;
  if (tracker.visualType === "bar" || tracker.visualType === "icon") {
    const icon = tracker.visualType === "icon";
    const max = icon ? normalizeIconMax(tracker.max) : finiteOptional(tracker.max);
    const current = boundedCurrent(value, max, icon);
    if (current === tracker.current && max === tracker.max) return tracker;
    return { ...tracker, current, max, updatedAt: now() };
  }
  if (tracker.visualType === "counter" || tracker.visualType === "readonly") {
    if (value === tracker.value) return tracker;
    return { ...tracker, value, updatedAt: now() };
  }
  return tracker;
}

export function toggleTracker(tracker: StatTracker): StatTracker {
  if (tracker.visualType !== "toggle") return tracker;
  return { ...tracker, enabled: !tracker.enabled, updatedAt: now() };
}

export function getTrackerDisplayValue(tracker: StatTracker): string {
  if (tracker.visualType === "bar") return `${finiteNumber(tracker.current)}${tracker.max !== undefined ? ` / ${finiteNumber(tracker.max)}` : ""}`;
  if (tracker.visualType === "icon") return `${boundedCurrent(tracker.current, normalizeIconMax(tracker.max), true)} / ${normalizeIconMax(tracker.max)}`;
  if (tracker.visualType === "counter" || tracker.visualType === "readonly") return String(finiteNumber(tracker.value ?? tracker.current));
  if (tracker.visualType === "toggle") return tracker.enabled ? "Actif" : "Inactif";
  return "—";
}
