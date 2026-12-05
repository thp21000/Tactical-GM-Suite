import type { StatTrackerVisualType } from "../statTypes";

export function finiteOptional(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export function finiteNumber(value: unknown, fallback = 0): number {
  return finiteOptional(value) ?? fallback;
}

export function barRatio(current?: number, max?: number): number {
  const limit = finiteNumber(max);
  return limit > 0 ? Math.min(1, Math.max(0, finiteNumber(current) / limit)) : 0;
}

// The scene uses hosted PNGs instead of runtime filters. Quantize the same
// current/max ratio as the panel's CSS grayscale filter to 5% increments.
export const BAR_ICON_SATURATION_STEP = 5;

export function barIconSaturation(current?: number, max?: number): number {
  return Math.round(barRatio(current, max) * 100 / BAR_ICON_SATURATION_STEP) * BAR_ICON_SATURATION_STEP;
}

export function barIconFilename(iconId: string, saturation: number): string {
  if (saturation === 100) return iconId + ".png";
  if (saturation === 0) return iconId + "-gray.png";
  return iconId + "-sat-" + saturation + ".png";
}

// CSS grayscale is a linear interpolation between original RGB and the
// luminance-gray RGB. Alpha is deliberately not part of this interpolation.
export function interpolateIconChannel(color: number, gray: number, saturation: number): number {
  return Math.round(gray + (color - gray) * saturation / 100);
}

export function normalizeIconMax(value?: number): number {
  return Math.min(6, Math.max(1, Math.round(finiteNumber(value, 1))));
}

export function boundedCurrent(value: unknown, max?: number, integral = false): number {
  const current = integral ? Math.round(finiteNumber(value)) : finiteNumber(value);
  const upper = finiteOptional(max);
  return Math.max(0, upper === undefined ? current : Math.min(current, Math.max(0, upper)));
}

type NumericFields = {
  visualType: StatTrackerVisualType;
  current?: number;
  max?: number;
  value?: number;
  enabled?: boolean;
};

// Retain finite optional values across type changes; normalize only the
// invariants of the active family. A legacy bar without a maximum stays
// unbounded above instead of silently losing its saved current value.
export function normalizeTrackerNumbers(input: NumericFields): Omit<NumericFields, "visualType"> {
  let current = finiteOptional(input.current);
  let max = finiteOptional(input.max);
  let value = finiteOptional(input.value);
  let enabled = typeof input.enabled === "boolean" ? input.enabled : undefined;
  if (max !== undefined) max = Math.max(0, max);
  switch (input.visualType) {
    case "bar":
      current = boundedCurrent(current ?? max ?? 0, max);
      break;
    case "icon":
      max = normalizeIconMax(max);
      current = boundedCurrent(current ?? 0, max, true);
      break;
    case "counter":
    case "readonly":
      value = value ?? current ?? 0;
      break;
    case "toggle":
      enabled = enabled ?? false;
      break;
  }
  return {current, max, value, enabled};
}

// UI arithmetic is deliberately limited to the supported simple operations.
// A leading minus is a relative subtraction, not an absolute assignment.
export function parseInlineMath(input: string, baseValue: number): number | null {
  const normalized = input.trim().replace(",", ".");
  if (!normalized || !Number.isFinite(baseValue)) return null;
  const operation = normalized.match(/^([+\-*/×÷xX])\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))$/);
  let result: number;
  if (operation) {
    const operator = operation[1], operand = Number(operation[2]);
    if (!Number.isFinite(operand)) return null;
    if (operator === "+") result = baseValue + operand;
    else if (operator === "-") result = baseValue - operand;
    else if (operator === "/" || operator === "÷") {
      if (operand === 0) return null;
      result = baseValue / operand;
    } else result = baseValue * operand;
  } else result = Number(normalized);
  return Number.isFinite(result) ? result : null;
}
