import { DOCK_FONT_FAMILY, estimatedTextWidth, type DockTextMeasure } from "./statDockLayout";

// Use the same font family, size and weight as the native Owlbear text.
// Cache only within a single synchronization, so font changes do not leave
// old widths behind. Fallback is deliberately safe in a non-browser context.
export function createDockTextMeasure(scale: number): DockTextMeasure {
  let context: CanvasRenderingContext2D | null = null;
  try {
    if (typeof document !== "undefined") context = document.createElement("canvas").getContext("2d");
  } catch { /* fallback below */ }
  const cache = new Map<string, number>();
  return (value, size, weight) => {
    const key = JSON.stringify([value, size, weight]);
    const old = cache.get(key);
    if (old !== undefined) return old;
    let width = estimatedTextWidth(value, size);
    if (context && scale > 0) {
      context.font = `${weight} ${Math.max(1, size * scale)}px ${DOCK_FONT_FAMILY}`;
      const metrics = context.measureText(value);
      const measured = metrics.width / scale;
      if (Number.isFinite(measured) && (measured > 0 || !value)) width = measured;
    }
    cache.set(key, width);
    return width;
  };
}
