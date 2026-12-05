import OBR, { buildText } from "@owlbear-rodeo/sdk";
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

// The browser and Owlbear can use different font renderers. Query the host's
// AUTO text bounds before building the real plate, never add a public probe.
export type DockTextRequest = { text: string; fontSize: number; weight: number };
export function dockTextKey(text: string, fontSize: number, weight: number): string {
  return JSON.stringify([text, fontSize, weight]);
}
const measuredWidths = new Map<string, { width: number; expires: number }>();
const CACHE_MS = 60_000;
const CACHE_LIMIT = 512;

export async function resolveDockTextMeasure(
  requests: readonly DockTextRequest[],
  scale: number,
  fallback: DockTextMeasure,
): Promise<DockTextMeasure> {
  const resolved = new Map<string, number>();
  const pending = new Map<string, DockTextRequest>();
  for (const request of requests) {
    if (!request.text) continue;
    const key = dockTextKey(request.text, request.fontSize, request.weight);
    const cached = measuredWidths.get(JSON.stringify([scale, key]));
    if (cached && cached.expires > Date.now()) resolved.set(key, cached.width);
    else pending.set(key, request);
  }

  if (pending.size && Number.isFinite(scale) && scale > 0) {
    const probes = [...pending.entries()].map(([key, request]) => ({
      key,
      item: buildText()
        .name("Tactical GM Suite — temporary text measurement")
        .textType("PLAIN")
        .plainText(request.text)
        .width("AUTO")
        .height(23 * scale)
        .fontFamily(DOCK_FONT_FAMILY)
        .fontSize(Math.max(1, request.fontSize * scale))
        .fontWeight(request.weight)
        .lineHeight(1)
        .padding(0)
        .textAlign("LEFT")
        .textAlignVertical("MIDDLE")
        .fillColor("#f5efe3")
        .fillOpacity(0)
        .strokeOpacity(0)
        .position({ x: 0, y: 0 })
        .layer("TEXT")
        .locked(true)
        .disableHit(true)
        .build(),
    }));
    const ids = probes.map(probe => probe.item.id);
    try {
      await OBR.scene.local.addItems(probes.map(probe => probe.item));
      await Promise.all(probes.map(async ({key, item}) => {
        try {
          const bounds = await OBR.scene.local.getItemBounds([item.id]);
          // Right edge relative to the anchor is more useful than total width
          // when a glyph has a negative left bearing.
          const width = (bounds.max.x - item.position.x) / scale;
          if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(bounds.width) || bounds.width <= 0) return;
          resolved.set(key, width);
          measuredWidths.set(JSON.stringify([scale, key]), {width, expires: Date.now() + CACHE_MS});
        } catch { /* the browser fallback covers unsupported or failed bounds */ }
      }));
    } catch (error) {
      console.debug("[Tactical GM Suite / Stat Dock] host text measurement unavailable", error);
    } finally {
      // Always remove the temporary, transparent local objects, even on error.
      try { await OBR.scene.local.deleteItems(ids); }
      catch (error) { console.debug("[Tactical GM Suite / Stat Dock] probe cleanup", error); }
    }
    while (measuredWidths.size > CACHE_LIMIT) {
      const oldest = measuredWidths.keys().next().value;
      if (oldest === undefined) break;
      measuredWidths.delete(oldest);
    }
  }
  return (text, fontSize, weight) =>
    resolved.get(dockTextKey(text, fontSize, weight)) ?? fallback(text, fontSize, weight);
}
