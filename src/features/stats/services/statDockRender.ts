import { buildImage, buildText, buildPath, Command, type Item, type Vector2 } from "@owlbear-rodeo/sdk";
import { nameBoxDimensions, loadThemeNameFont, makeNameOutline, type NameOutline } from "./statTokenNameOutline";
import { THEME_NAME_FONTS, type TokenNameSettings } from "./statTokenNameSettings";
import type { StatTrackedToken } from "../statTypes";
import { STAT_OVERLAY_METADATA_KEY, type StatOverlayObrMetadata } from "./statTokenOverlayObrAdapter";
import type { StatTokenSyncItem } from "./statTokenSync";
import { normalizeTrackerIconId } from "./statTrackerIcons";
import { finiteNumber, barRatio, barIconSaturation, barIconFilename } from "./statTrackerNumbers";
import accentPalette from "./statIconAccents.json";
import { type DockCell, type PreparedAudience, ICON_UNIT_SIZE, ICON_UNIT_GAP,
  VALUE_TILE_SIZE, VALUE_TILE_X, VALUE_ICON_RATIO, BAR_TILE_SIZE, BAR_TILE_X, BAR_ICON_RATIO,
  iconUnitCount, displayValue, valueGeometry, barGeometry, DOCK_FONT_FAMILY, DOCK_NAME_WEIGHT, DOCK_VALUE_WEIGHT } from "./statDockLayout";

type RenderContext = { token: StatTrackedToken; sourceItemId: string; metadata: StatOverlayObrMetadata; scale: number; sceneDpi: number };
type TextAlign = "LEFT" | "CENTER" | "RIGHT";

const COLOR_TEXT = "#f5efe3";
const COLOR_VALUE = "#fff0cf";
const COLOR_MUTED = "#aaacb1";
const ASSET_VERSION = "1";
const palette = new Set([...Object.values(accentPalette.icons), ...Object.values(accentPalette.categories), "#4fb5ff"]);
function accentKey(color: string): string {
  return (palette.has(color) ? color : "#4fb5ff").slice(1);
}
function sanitizeId(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]+/g, "-");
}
function staticAsset(name: string): string {
  return new URL(import.meta.env.BASE_URL + "assets/stats/" + name, window.location.origin).href;
}
function dockAsset(name: string): string {
  return staticAsset("dock-v" + ASSET_VERSION + "/" + name);
}

// The scene uses only hosted, self-contained images and native Text.
// No data: URLs, shape primitives, or post-creation Text mutation.
function elementMetadata(metadata: StatOverlayObrMetadata, element: string) {
  return { [STAT_OVERLAY_METADATA_KEY]: { ...metadata, element } };
}

function imageFrame(
  ctx: RenderContext,
  id: string,
  url: string,
  mime: string,
  logicalWidth: number,
  logicalHeight: number,
  position: Vector2,
  width: number,
  height: number,
  zIndex: number,
): Item {
  return buildImage(
    { width: logicalWidth, height: logicalHeight, url, mime },
    {
      dpi: logicalWidth,
      offset: { x: logicalWidth / 2, y: logicalHeight / 2 },
    },
  )
    .id(id)
    .name(`Stats Dock — ${ctx.token.name}`)
    .position({ x: position.x + width / 2, y: position.y + height / 2 })
    .rotation(0)
    .scale({
      x: width / ctx.sceneDpi,
      y: (height * logicalWidth) / (logicalHeight * ctx.sceneDpi),
    })
    .layer("ATTACHMENT")
    .zIndex(zIndex)
    .attachedTo(ctx.sourceItemId)
    .locked(true)
    .disableHit(true)
    .disableAutoZIndex(true)
    .disableAttachmentBehavior(["COPY", "SCALE", "ROTATION"])
    .metadata(elementMetadata(ctx.metadata, id))
    .build();
}

function plateItem(
  ctx: RenderContext, id: string, item: StatTokenSyncItem | undefined,
  position: Vector2, width: number, height: number, muted = false,
): Item {
  const asset = item?.mode === "toggle"
    ? (item.enabled ? "toggle-" + accentKey(item.accentColor) + ".svg" : "stat-plate-muted.svg")
    : muted ? "stat-plate-muted.svg" : "stat-plate.svg";
  const url = asset.startsWith("toggle-") ? dockAsset(asset) : staticAsset(asset);
  return imageFrame(ctx, id, url, "image/svg+xml", 320, 96, position, width, height, -30);
}

function unitFrameItem(
  ctx: RenderContext, id: string, item: StatTokenSyncItem,
  position: Vector2, size: number, active: boolean,
): Item {
  const url = active ? dockAsset("unit-" + accentKey(item.accentColor) + ".svg")
    : staticAsset("stat-unit-muted.svg");
  return imageFrame(ctx, id, url, "image/svg+xml", 96, 96, position, size, size, -30);
}

function textItem(
  ctx: RenderContext,
  id: string,
  value: string,
  position: Vector2,
  width: number | "AUTO",
  height: number,
  fontSize: number,
  color = COLOR_TEXT,
  weight = 600,
  align: TextAlign = "LEFT",
): Item {
  return buildText()
    .id(id)
    .name(`Stats Dock — ${ctx.token.name}`)
    .textType("PLAIN")
    .plainText(value)
    .width(width === "AUTO" ? "AUTO" : Math.max(1, width))
    .height(Math.max(1, height))
    .fontFamily(DOCK_FONT_FAMILY)
    .fontSize(Math.max(1, fontSize))
    .fontWeight(weight)
    .lineHeight(1)
    .padding(0)
    .textAlign(align)
    .textAlignVertical("MIDDLE")
    .fillColor(color)
    .position(position)
    .rotation(0)
    .layer("ATTACHMENT")
    .attachedTo(ctx.sourceItemId)
    .locked(true)
    .disableHit(true)
    .disableAutoZIndex(true)
    .disableAttachmentBehavior(["COPY", "SCALE", "ROTATION"])
    .metadata(elementMetadata(ctx.metadata, id))
    .build();
}

function iconItem(
  ctx: RenderContext, id: string, item: StatTokenSyncItem,
  center: Vector2, size: number, active = true,
): Item | null {
  if (!item.iconSrc) return null;
  const iconId = normalizeTrackerIconId(item.iconId);
  const saturation = item.mode === "bar" ? barIconSaturation(item.current, item.max) : active ? 100 : 0;
  const url = dockAsset("icons/" + barIconFilename(iconId, saturation));
  // Generated icons are 256 x 256 with original aspect ratio and alpha preserved.
  return imageFrame(ctx, id, url, "image/png", 256, 256,
    { x: center.x - size / 2, y: center.y - size / 2 }, size, size, -10);
}

function iconTile(
  ctx: RenderContext,
  baseId: string,
  item: StatTokenSyncItem,
  position: Vector2,
  size: number,
  active = true,
): Item[] {
  const icon = iconItem(
    ctx,
    `${baseId}-icon`,
    item,
    { x: position.x + size / 2, y: position.y + size / 2 },
    size * (item.mode === "bar" ? BAR_ICON_RATIO : VALUE_ICON_RATIO),
    active,
  );
  return icon ? [icon] : [];
}

function valueOrToggleItems(
  ctx: RenderContext,
  item: StatTokenSyncItem,
  cell: DockCell,
  origin: Vector2,
): Item[] {
  const s = ctx.scale;
  const x = origin.x + cell.x;
  const y = origin.y + cell.y;
  const baseId = `${ctx.metadata.overlayId}-${sanitizeId(item.id)}`;
  const active = item.mode !== "toggle" || item.enabled === true;
  const geometry = cell.valueGeometry ?? valueGeometry(item);
  if (geometry.iconOnly) {
    return [
      unitFrameItem(ctx, `${baseId}-plate`, item, { x, y }, cell.height, active),
      ...iconTile(ctx, baseId, item, {
        x: x + (cell.width - VALUE_TILE_SIZE * s) / 2,
        y: y + (cell.height - VALUE_TILE_SIZE * s) / 2,
      }, VALUE_TILE_SIZE * s, active),
    ];
  }
  const result: Item[] = [
    plateItem(ctx, `${baseId}-plate`, item, { x, y }, cell.width, cell.height),
  ];

  const tileSize = VALUE_TILE_SIZE * s;
  const tilePos = {
    x: x + VALUE_TILE_X * s,
    y: y + (cell.height - tileSize) / 2,
  };
  result.push(...iconTile(ctx, baseId, item, tilePos, tileSize, active));

  const textX = x + geometry.textX * s;
  const textHeight = 23 * s;
  const textY = y + (cell.height - textHeight) / 2;

  // One line means the host lays out all glyphs together. AUTO prevents
  // wrapping or clipping even when the host font differs from the iframe.
  result.push(textItem(
    ctx,
    `${baseId}-line`,
    geometry.text,
    { x: textX, y: textY },
    "AUTO",
    textHeight,
    geometry.fontSize * s,
    active ? COLOR_TEXT : COLOR_MUTED,
    geometry.weight,
  ));
  return result;
}

function barItems(
  ctx: RenderContext,
  item: StatTokenSyncItem,
  cell: DockCell,
  origin: Vector2,
): Item[] {
  const s = ctx.scale;
  const x = origin.x + cell.x;
  const y = origin.y + cell.y;
  const baseId = `${ctx.metadata.overlayId}-${sanitizeId(item.id)}`;
  const result: Item[] = [
    plateItem(ctx, `${baseId}-plate`, item, { x, y }, cell.width, cell.height),
  ];

  const tileSize = BAR_TILE_SIZE * s;
  const tilePos = {
    x: x + BAR_TILE_X * s,
    y: y + (cell.height - tileSize) / 2,
  };
  result.push(...iconTile(ctx, baseId, item, tilePos, tileSize, true));

  const geometry = cell.barGeometry ?? barGeometry(item);
  const contentX = x + geometry.textX * s;
  const value = displayValue(item);
  const valueX = x + geometry.valueX * s;
  const textHeight = geometry.textHeight * s;
  const textY = y + geometry.textY * s;

  if (geometry.name) result.push(
    textItem(
      ctx,
      `${baseId}-name`,
      geometry.name,
      { x: contentX, y: textY },
      "AUTO",
      textHeight,
      18 * s,
      COLOR_TEXT,
      DOCK_NAME_WEIGHT,
    ),
  );
  result.push(
    textItem(
      ctx,
      `${baseId}-value`,
      value,
      { x: valueX, y: textY },
      "AUTO",
      textHeight,
      18 * s,
      COLOR_VALUE,
      DOCK_VALUE_WEIGHT,
      "LEFT",
    ),
  );

  const trackX = x + geometry.trackX * s;
  const trackY = y + geometry.trackY * s;
  const trackWidth = geometry.trackWidth * s;
  const trackHeight = geometry.trackHeight * s;
  result.push(imageFrame(ctx, baseId + "-track", dockAsset("bar-track.svg"),
    "image/svg+xml", 200, 24, { x: trackX, y: trackY }, trackWidth, trackHeight, -20));
  const ratio = barRatio(item.current, item.max);
  if (ratio > 0) {
    const inset = 1.3 * s;
    const available = Math.max(0, trackWidth - inset * 2);
    const fillWidth = available * ratio;
    if (fillWidth > 0) result.push(imageFrame(ctx, baseId + "-fill",
      dockAsset("fill-" + accentKey(item.accentColor) + ".svg"), "image/svg+xml",
      200, 24, { x: trackX + inset, y: trackY + inset },
      fillWidth, trackHeight - inset * 2, -14));
  }
  return result;
}

function iconUnitItems(
  ctx: RenderContext,
  item: StatTokenSyncItem,
  cell: DockCell,
  origin: Vector2,
): Item[] {
  const result: Item[] = [];
  const max = iconUnitCount(item);
  const current = Math.min(max, Math.max(0, Math.round(finiteNumber(item.current))));
  const size = ICON_UNIT_SIZE * ctx.scale;
  const gap = ICON_UNIT_GAP * ctx.scale;
  const startX = origin.x + cell.x;
  const y = origin.y + cell.y;
  const baseId = `${ctx.metadata.overlayId}-${sanitizeId(item.id)}`;

  for (let index = 0; index < max; index += 1) {
    const active = index < current;
    const x = startX + index * (size + gap);
    const unitId = `${baseId}-unit-${index}`;
    result.push(
      unitFrameItem(ctx, `${unitId}-frame`, item, { x, y }, size, active),
    );
    const icon = iconItem(
      ctx,
      `${unitId}-icon`,
      item,
      { x: x + size / 2, y: y + size / 2 },
      size * 0.76,
      active,
    );
    if (icon) result.push(icon);
  }
  return result;
}

function overflowItems(
  ctx: RenderContext,
  cell: DockCell,
  origin: Vector2,
): Item[] {
  const x = origin.x + cell.x;
  const y = origin.y + cell.y;
  const baseId = `${ctx.metadata.overlayId}-overflow`;
  return [
    plateItem(
      ctx,
      `${baseId}-plate`,
      undefined,
      { x, y },
      cell.width,
      cell.height,
      true,
    ),
    textItem(
      ctx,
      `${baseId}-text`,
      `+${cell.overflowCount ?? 0}`,
      { x, y },
      cell.width,
      cell.height,
      16 * ctx.scale,
      COLOR_MUTED,
      800,
      "CENTER",
    ),
  ];
}

export function audienceItems(
  token: StatTrackedToken,
  sourceItemId: string,
  audience: PreparedAudience,
  origin: Vector2,
  scale: number,
  sceneDpi: number,
): Item[] {
  if (!audience.layout || !audience.metadata) return [];
  const ctx: RenderContext = {
    token,
    sourceItemId,
    metadata: audience.metadata,
    scale,
    sceneDpi,
  };
  return audience.layout.cells.flatMap((cell) => {
    if (cell.kind === "overflow") return overflowItems(ctx, cell, origin);
    const item = cell.item;
    if (!item) return [];
    if (item.mode === "bar") return barItems(ctx, item, cell, origin);
    if (item.mode === "icon") return iconUnitItems(ctx, item, cell, origin);
    return valueOrToggleItems(ctx, item, cell, origin);
  });
}


type NameVisual = ReturnType<typeof nameBoxDimensions> & {text:string; fontFamily:string; fontSize:number; textHeight:number; outline:NameOutline|null};

export async function prepareTokenName(token:StatTrackedToken, settings:TokenNameSettings, fontSize:number):Promise<NameVisual> {
  const text=token.name.replace(/\s+/gu," ").trim().normalize("NFC");
  const theme=THEME_NAME_FONTS.some(entry=>entry.font===settings.tokenNameFont);
  const font=theme?await loadThemeNameFont(settings.tokenNameFont):null;
  const outline=font?makeNameOutline(text,font,fontSize):null;
  // Limit path complexity and retain a readable fallback for missing glyphs.
  const usable=outline&&outline.commands.length<=5000?outline:null;
  const fontFamily=theme&&!usable?"Georgia":settings.tokenNameFont;
  let width=usable?.width??Math.max(fontSize,text.length*fontSize*.7);
  const textHeight=usable?.height??fontSize*1.25;
  if(!usable) {
    try {
      const ctx=document.createElement("canvas").getContext("2d");
      if(ctx){
        ctx.font=`700 ${fontSize}px "${fontFamily}"`;
        width=Math.max(fontSize,ctx.measureText(text).width);
      }
    } catch { /* use safe approximate width */ }
  }
  return {...nameBoxDimensions(width,textHeight,fontSize,settings.tokenNameBackground),text,fontFamily,fontSize,textHeight,outline:usable};
}

export function tokenNameItems(token:StatTrackedToken, metadata:StatOverlayObrMetadata, center:Vector2, visual:NameVisual, sceneDpi:number):Item[] {
  const id=metadata.overlayId+"-token-name";
  const result:Item[]=[];
  if(visual.padX>0) {
    const ctx:RenderContext={token,metadata,sourceItemId:metadata.sourceItemId,scale:1,sceneDpi};
    result.push(imageFrame(ctx,id+"-background",staticAsset("stat-name-background.svg"),"image/svg+xml",320,96,
      {x:center.x-visual.width/2,y:center.y},visual.width,visual.height,-30));
  }
  if(visual.outline) {
    const codes={M:Command.MOVE,L:Command.LINE,Q:Command.QUAD,C:Command.CUBIC,Z:Command.CLOSE};
    const commands=visual.outline.commands.map(([op,...coords])=>[codes[op],...coords]) as Parameters<ReturnType<typeof buildPath>["commands"]>[0];
    result.push(buildPath()
      .id(id).name("Stats — nom du token")
      .commands(commands).fillRule("nonzero").fillColor(COLOR_TEXT).fillOpacity(1).strokeOpacity(0).strokeWidth(0)
      .position({x:center.x-visual.outline.width/2,y:center.y+visual.padY})
      .rotation(0).layer("ATTACHMENT").zIndex(-5).attachedTo(metadata.sourceItemId)
      .locked(true).disableHit(true).disableAutoZIndex(true)
      .disableAttachmentBehavior(["COPY","SCALE","ROTATION"])
      .metadata(elementMetadata(metadata,id)).build());
  } else {
    // Preserve the established native centered, no-wrap text behavior.
    const width=Math.max(100,(Array.from(visual.text).length+4)*visual.fontSize*2);
    result.push(buildText()
      .id(id).name("Stats — nom du token")
      .textType("PLAIN").plainText(visual.text).width(width).height(visual.textHeight)
      .fontFamily(visual.fontFamily).fontSize(visual.fontSize).fontWeight(700)
      .lineHeight(1).padding(0).textAlign("CENTER").textAlignVertical("MIDDLE")
      .fillColor(COLOR_TEXT).position({x:center.x-width/2,y:center.y+visual.padY})
      .rotation(0).layer("ATTACHMENT").attachedTo(metadata.sourceItemId)
      .locked(true).disableHit(true).disableAutoZIndex(true)
      .disableAttachmentBehavior(["COPY","SCALE","ROTATION"])
      .metadata(elementMetadata(metadata,id)).build());
  }
  return result;
}
