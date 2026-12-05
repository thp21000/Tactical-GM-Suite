import { finiteNumber, normalizeIconMax } from "./statTrackerNumbers.ts";
import type { BoundingBox, Vector2 } from "@owlbear-rodeo/sdk";
import type { StatTrackerVisibility } from "../statTypes";
import type { StatTokenDockPosition } from "./statRoomSettings";
import type { StatOverlayObrMetadata } from "./statTokenOverlayObrAdapter";
import type { StatTokenSyncItem, StatTokenSyncPayload } from "./statTokenSync";

// Pure layout: no Owlbear writes, browser state or rendering dependencies.
export type DockCell = {
  item?: StatTokenSyncItem;
  overflowCount?: number;
  kind: "tracker" | "overflow";
  x: number;
  y: number;
  width: number;
  height: number;
  valueGeometry?: ReturnType<typeof valueGeometry>;
  barGeometry?: ReturnType<typeof barGeometry>;
};

export type DockLayout = { cells: DockCell[]; width: number; height: number };
export type PreparedAudience = {
  visibility: StatTrackerVisibility;
  payload: StatTokenSyncPayload;
  metadata?: StatOverlayObrMetadata;
  layout?: DockLayout;
};

type Row = { cells: DockCell[]; width: number; height: number };
export const MAX_TRACKERS = 6;
export const TOKEN_GAP = 4.5;
export const AUDIENCE_GAP = 0.5;
export const ITEM_GAP = 2.5;
export const ROW_GAP = 1.25;
export const ITEM_HEIGHT = 40;
export const BAR_HEIGHT = 56 * 0.9;
export const ICON_UNIT_SIZE = 34;
export const ICON_UNIT_GAP = 4 * 0.5;
export const OVERFLOW_WIDTH = 48;
export const OVERFLOW_HEIGHT = 28;

// Icon tile and rendered image geometry are shared by layout and renderer.
// Half the previous empty space after the actual image box, not half its size.
export const VALUE_TILE_SIZE = 31;
export const VALUE_TILE_X = 5;
export const VALUE_ICON_RATIO = 0.86;
export const BAR_TILE_SIZE = 38;
export const BAR_TILE_X = 7;
export const BAR_ICON_RATIO = 0.84;
export const VALUE_ICON_RIGHT = VALUE_TILE_X + VALUE_TILE_SIZE * (1 + VALUE_ICON_RATIO) / 2;
export const BAR_ICON_RIGHT = BAR_TILE_X + BAR_TILE_SIZE * (1 + BAR_ICON_RATIO) / 2;
export const VALUE_ICON_SLOT = VALUE_ICON_RIGHT + (41 - VALUE_ICON_RIGHT) * 0.5;
export const BAR_ICON_SLOT = BAR_ICON_RIGHT + (53 - BAR_ICON_RIGHT) * 0.5;
export const VALUE_RIGHT_PADDING = 9 * 0.5;
export const TOGGLE_RIGHT_PADDING = 2.7 * 0.5;
export const BAR_RIGHT_PADDING = 10;
export const VALUE_LINE_FONT_SIZE = 18;
export const VALUE_LINE_FONT_WEIGHT = 700;
export const VALUE_LINE_SEPARATOR = "\u00a0";
export const BAR_TEXT_GAP = 8;
export const MIN_BAR_CONTENT_WIDTH = 76;
export const DOCK_FONT_FAMILY = "Georgia";
export const DOCK_NAME_WEIGHT = 650;
export const DOCK_VALUE_WEIGHT = 760;
export type DockTextMeasure = (text: string, fontSize: number, weight: number) => number;
export const BAR_TEXT_HEIGHT = 22;
export const BAR_TEXT_Y = 11.5;
export const BAR_TRACK_Y = 34;
export const BAR_TRACK_HEIGHT = 10;

// The existing SVG frame is inset from its logical bounds. A long label
// needs sufficient room to avoid overlapping its outer stroke.
const PLATE_INNER_EDGE_RATIO = 15 / 320;

export function tokenScale(bounds: BoundingBox, sceneDpi: number): number {
  const diameter = Math.max(bounds.width, bounds.height);
  if (!Number.isFinite(diameter) || !Number.isFinite(sceneDpi) || sceneDpi <= 0) {
    return 1;
  }
  return Math.max(0.25, diameter / sceneDpi);
}

export function iconUnitCount(item: StatTokenSyncItem): number {
  return normalizeIconMax(item.max);
}

export function shortName(value: string, max = 11): string {
  const characters = Array.from(value.trim());
  return characters.length <= max ? characters.join("") : `${characters.slice(0, max - 1).join("")}…`;
}

export function displayValue(item: StatTokenSyncItem): string {
  if (item.visualType === "counter" || item.visualType === "readonly") {
    return String(finiteNumber(item.value ?? item.current, 0));
  }
  if (item.visualType === "bar") return `${finiteNumber(item.current, 0)}/${finiteNumber(item.max, 0)}`;
  return "";
}

export function estimatedTextWidth(value: string, fontSize: number): number {
  const units = Array.from(value).reduce((width, character) => {
    if (/\s/u.test(character)) return width + 0.32;
    if (/[MW@%]/u.test(character)) return width + 0.86;
    if (/[ilI|.,:;!'`]/u.test(character)) return width + 0.3;
    if (/[A-ZÀ-ÖØ-Þ]/u.test(character)) return width + 0.66;
    if (/[0-9]/u.test(character)) return width + 0.65;
    return width + 0.54;
  }, 0);
  return Math.ceil(units * fontSize * 1.08);
}

// The text box must be wide enough to prevent SDK line wrapping. Its
// safety allowance is NOT part of the measured distance between glyphs.
export function valueTextWidth(item: StatTokenSyncItem, fontSize: number, measure: DockTextMeasure = estimatedTextWidth): number {
  const value = displayValue(item);
  const digits = (value.match(/[0-9]/g) ?? []).length;
  const other = Array.from(value).length - digits;
  const safe = (digits * 0.68 + other * 0.45) * fontSize + 3;
  return Math.max(12, Math.ceil(measure(value, fontSize, DOCK_VALUE_WEIGHT) + 4), Math.ceil(safe));
}

// A single native line, with a non-breaking space, delegates the exact
// title/value spacing to Owlbear's own font renderer. Measurement is only
// used for the plate, never to position the second part of the text.
export function valueGeometry(item: StatTokenSyncItem, measure: DockTextMeasure = estimatedTextWidth) {
  const toggle = item.mode === "toggle";
  const name = shortName(item.name, toggle ? 16 : 11);
  const value = toggle ? "" : displayValue(item);
  const text = toggle || !name ? (toggle ? name : value) : name + VALUE_LINE_SEPARATOR + value;
  const fontSize = toggle ? 17 : VALUE_LINE_FONT_SIZE;
  const weight = toggle ? (item.enabled ? 700 : 580) : VALUE_LINE_FONT_WEIGHT;
  const textWidth = Math.max(0, measure(text, fontSize, weight));
  const textX = VALUE_ICON_SLOT;
  const rightPadding = toggle ? TOGGLE_RIGHT_PADDING : VALUE_RIGHT_PADDING;
  // Account for the inner stroke of the 320-wide SVG frame. There is no
  // longer a separate numeric safety box adding empty visible space.
  const width = (textX + textWidth + rightPadding) / (1 - PLATE_INNER_EDGE_RATIO);
  return { name, text, fontSize, weight, textWidth, textX, width, rightPadding };
}

export function barGeometry(item: StatTokenSyncItem, measure: DockTextMeasure = estimatedTextWidth) {
  const name = shortName(item.name, 16);
  const nameWidth = Math.max(0, measure(name, 18, DOCK_NAME_WEIGHT));
  const nameBoxWidth = Math.max(14, nameWidth + 4);
  const valueWidth = valueTextWidth(item, 18, measure);
  const textX = BAR_ICON_SLOT;
  const valueX = textX + nameWidth + BAR_TEXT_GAP;
  const trackWidth = Math.max(MIN_BAR_CONTENT_WIDTH, nameWidth + BAR_TEXT_GAP + valueWidth);
  return {
    name, textX, valueX, nameWidth, nameBoxWidth, valueWidth,
    width: textX + trackWidth + BAR_RIGHT_PADDING,
    height: BAR_HEIGHT, textY: BAR_TEXT_Y, textHeight: BAR_TEXT_HEIGHT,
    trackX: textX, trackY: BAR_TRACK_Y, trackWidth, trackHeight: BAR_TRACK_HEIGHT,
  };
}

export function cellSize(item: StatTokenSyncItem, scale: number, measure: DockTextMeasure = estimatedTextWidth) {
  if (item.mode === "bar") {
    const geometry = barGeometry(item, measure);
    return { width: geometry.width * scale, height: geometry.height * scale, barGeometry: geometry };
  }
  if (item.mode === "icon") {
    const units = iconUnitCount(item);
    return {
      width: (units * ICON_UNIT_SIZE + (units - 1) * ICON_UNIT_GAP) * scale,
      height: ICON_UNIT_SIZE * scale,
    };
  }
  const geometry = valueGeometry(item, measure);
  return { width: geometry.width * scale, height: ITEM_HEIGHT * scale, valueGeometry: geometry };
}

// Visible frame stroke starts 6/96 into plates and 3/96 into unit frames.
// Halving only the logical row gap would leave most of the visible gap intact.
export function frameInset(cell: DockCell): number {
  return cell.height * (cell.item?.mode === "icon" ? 3 : 6) / 96;
}
function rowInset(cells: DockCell[]): number {
  return cells.length ? Math.min(...cells.map(frameInset)) : 0;
}
function layoutEdgeInset(layout: DockLayout, bottom: boolean): number {
  const cells = layout.cells.filter(cell => bottom
    ? Math.abs(cell.y + cell.height - layout.height) < 1e-6
    : Math.abs(cell.y) < 1e-6);
  return rowInset(cells);
}
export function compactRowGap(before: number, after: number, scale: number, gap = ROW_GAP): number {
  // A small logical overlap is intentional; the painted strokes do not overlap.
  return gap * scale - (before + after) / 2;
}

export function dockLayout(payload: StatTokenSyncPayload, scale: number, measure: DockTextMeasure = estimatedTextWidth): DockLayout {
  const visible = payload.items.slice(0, MAX_TRACKERS);
  const hidden = Math.max(0, payload.items.length - visible.length);
  const rows: Row[] = [];
  let inline: StatTokenSyncItem[] = [];

  const flushInline = () => {
    if (!inline.length) return;
    let x = 0;
    let height = 0;
    const cells = inline.map((item, index) => {
      if (index > 0) x += ITEM_GAP * scale;
      const size = cellSize(item, scale, measure);
      const cell: DockCell = { kind: "tracker", item, x, y: 0, ...size };
      x += size.width;
      height = Math.max(height, size.height);
      return cell;
    });
    rows.push({ cells, width: x, height });
    inline = [];
  };

  for (const item of visible) {
    if (item.mode === "bar" || item.mode === "icon") {
      flushInline();
      const size = cellSize(item, scale, measure);
      rows.push({
        cells: [{ kind: "tracker", item, x: 0, y: 0, ...size }],
        ...size,
      });
    } else {
      inline.push(item);
      if (inline.length === 3) flushInline();
    }
  }
  flushInline();

  if (hidden > 0) {
    rows.push({
      cells: [{
        kind: "overflow",
        overflowCount: hidden,
        x: 0,
        y: 0,
        width: OVERFLOW_WIDTH * scale,
        height: OVERFLOW_HEIGHT * scale,
      }],
      width: OVERFLOW_WIDTH * scale,
      height: OVERFLOW_HEIGHT * scale,
    });
  }

  const width = rows.reduce((max, row) => Math.max(max, row.width), 0);
  const cells: DockCell[] = [];
  let y = 0;
  rows.forEach((row, rowIndex) => {
    const offsetX = (width - row.width) / 2;
    row.cells.forEach((cell) => cells.push({
      ...cell,
      x: offsetX + cell.x,
      y,
    }));
    y += row.height;
    if (rowIndex < rows.length - 1) y += compactRowGap(rowInset(row.cells), rowInset(rows[rowIndex + 1].cells), scale);
  });
  return { cells, width, height: y };
}


export function audienceOrigins(
  bounds: BoundingBox,
  audiences: PreparedAudience[],
  position: StatTokenDockPosition,
  scale: number,
): Map<StatTrackerVisibility, Vector2> {
  const result = new Map<StatTrackerVisibility, Vector2>();
  const tokenGap = TOKEN_GAP * scale;
  let previous: DockLayout | undefined;
  let cursor = position === "top"
    ? bounds.min.y - tokenGap
    : bounds.max.y + tokenGap;

  for (const audience of audiences) {
    if (!audience.layout) continue;
    if (previous) {
      const gap = compactRowGap(layoutEdgeInset(previous, position === "bottom"),
        layoutEdgeInset(audience.layout, position === "top"), scale, AUDIENCE_GAP);
      cursor += position === "top" ? -gap : gap;
    }
    const x = bounds.center.x - audience.layout.width / 2;
    const y = position === "top"
      ? cursor - audience.layout.height
      : cursor;
    result.set(audience.visibility, { x, y });
    cursor = position === "top"
      ? y
      : y + audience.layout.height;
    previous = audience.layout;
  }
  return result;
}

