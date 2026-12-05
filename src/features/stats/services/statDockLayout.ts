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
export const AUDIENCE_GAP = 1;
export const ITEM_GAP = 2.5;
export const ROW_GAP = 2.5;
export const ITEM_HEIGHT = 40;
export const BAR_HEIGHT = 56;
export const ICON_UNIT_SIZE = 34;
export const ICON_UNIT_GAP = 4;
export const OVERFLOW_WIDTH = 48;
export const OVERFLOW_HEIGHT = 28;

export const VALUE_ICON_SLOT = 41;
export const BAR_ICON_SLOT = 53;
export const VALUE_RIGHT_PADDING = 9;
export const BAR_RIGHT_PADDING = 10;
export const TEXT_GAP = 8;
export const MIN_VALUE_CONTENT_WIDTH = 34;
export const MIN_TOGGLE_CONTENT_WIDTH = 42;
export const MIN_BAR_CONTENT_WIDTH = 76;
export const MIN_VALUE_TEXT_WIDTH = 34;
export const MIN_BAR_VALUE_TEXT_WIDTH = 52;


export function finiteNumber(value: number | undefined, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
export function barRatio(current?: number, max?: number): number {
  const limit = finiteNumber(max);
  return limit > 0 ? Math.min(1, Math.max(0, finiteNumber(current) / limit)) : 0;
}
export function tokenScale(bounds: BoundingBox, sceneDpi: number): number {
  const diameter = Math.max(bounds.width, bounds.height);
  if (!Number.isFinite(diameter) || !Number.isFinite(sceneDpi) || sceneDpi <= 0) {
    return 1;
  }
  return Math.max(0.25, diameter / sceneDpi);
}

export function iconUnitCount(item: StatTokenSyncItem): number {
  return Math.min(6, Math.max(1, Math.round(finiteNumber(item.max, 1))));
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
    if (/[ilI1|.,:;!'`]/u.test(character)) return width + 0.3;
    if (/[A-ZÀ-ÖØ-Þ]/u.test(character)) return width + 0.66;
    if (/[0-9]/u.test(character)) return width + 0.56;
    return width + 0.54;
  }, 0);
  return Math.ceil(units * fontSize * 1.08);
}

export function valueTextWidth(item: StatTokenSyncItem, fontSize: number): number {
  const minimum = item.mode === "bar"
    ? MIN_BAR_VALUE_TEXT_WIDTH
    : MIN_VALUE_TEXT_WIDTH;
  return Math.max(minimum, estimatedTextWidth(displayValue(item), fontSize));
}

export function cellSize(item: StatTokenSyncItem, scale: number) {
  if (item.mode === "bar") {
    const nameWidth = estimatedTextWidth(shortName(item.name, 16), 18);
    const valueWidth = valueTextWidth(item, 18);
    const contentWidth = Math.max(
      MIN_BAR_CONTENT_WIDTH,
      nameWidth + TEXT_GAP + valueWidth,
    );
    return {
      width: (BAR_ICON_SLOT + contentWidth + BAR_RIGHT_PADDING) * scale,
      height: BAR_HEIGHT * scale,
    };
  }

  if (item.mode === "icon") {
    const units = iconUnitCount(item);
    return {
      width: (units * ICON_UNIT_SIZE + (units - 1) * ICON_UNIT_GAP) * scale,
      height: ICON_UNIT_SIZE * scale,
    };
  }

  const name = shortName(item.name, item.mode === "toggle" ? 16 : 11);
  const nameFontSize = 17;
  const nameWidth = estimatedTextWidth(name, nameFontSize);
  const valueWidth = item.mode === "toggle"
    ? 0
    : valueTextWidth(item, 20);
  const contentWidth = item.mode === "toggle"
    ? Math.max(MIN_TOGGLE_CONTENT_WIDTH, nameWidth)
    : Math.max(MIN_VALUE_CONTENT_WIDTH, nameWidth + TEXT_GAP + valueWidth);

  return {
    width: (VALUE_ICON_SLOT + contentWidth + VALUE_RIGHT_PADDING) * scale,
    height: ITEM_HEIGHT * scale,
  };
}

export function dockLayout(payload: StatTokenSyncPayload, scale: number): DockLayout {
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
      const size = cellSize(item, scale);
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
      const size = cellSize(item, scale);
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
    if (rowIndex < rows.length - 1) y += ROW_GAP * scale;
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
  const groupGap = AUDIENCE_GAP * scale;
  let cursor = position === "top"
    ? bounds.min.y - tokenGap
    : bounds.max.y + tokenGap;

  for (const audience of audiences) {
    if (!audience.layout) continue;
    const x = bounds.center.x - audience.layout.width / 2;
    const y = position === "top"
      ? cursor - audience.layout.height
      : cursor;
    result.set(audience.visibility, { x, y });
    cursor = position === "top"
      ? y - groupGap
      : y + audience.layout.height + groupGap;
  }
  return result;
}

