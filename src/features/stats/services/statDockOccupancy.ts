import type { Item } from "@owlbear-rodeo/sdk";
import { STAT_OVERLAY_METADATA_KEY, STAT_OVERLAY_KIND } from "./statTokenOverlayObrAdapter";
import type { StatRoomSettings, StatTokenDockPosition } from "./statRoomSettings";
import type { OccupiedSides } from "./statConditionBadgeLayout";

// Observe actual scene overlays rather than the configured showOnToken flag.
// Side tags survive movement and settings changes while the new dock builds.
export function dockOverlaySource(item:Item):string|undefined {
  const data=item.metadata?.[STAT_OVERLAY_METADATA_KEY] as Record<string,unknown>|undefined;
  return data?.kind===STAT_OVERLAY_KIND && typeof data.sourceItemId==="string" && item.visible!==false
    ? data.sourceItemId : undefined;
}
export function dockOverlaySide(item:Item, settings:StatRoomSettings):StatTokenDockPosition {
  const data=item.metadata?.[STAT_OVERLAY_METADATA_KEY] as Record<string,unknown>|undefined;
  if(data?.dockSide==="top"||data?.dockSide==="bottom")return data.dockSide;
  const name=typeof data?.element==="string"&&/-token-name(?:-background)?$/.test(data.element);
  return name?settings.tokenNamePosition:settings.tokenStatsPosition;
}
export function occupiedDockSides(items:Item[],settings:StatRoomSettings):Map<string,OccupiedSides> {
  const result=new Map<string,OccupiedSides>();
  for(const item of items){
    const source=dockOverlaySource(item);
    if(!source)continue;
    const sides=result.get(source)??{top:false,bottom:false};
    sides[dockOverlaySide(item,settings)]=true;
    result.set(source,sides);
  }
  return result;
}
