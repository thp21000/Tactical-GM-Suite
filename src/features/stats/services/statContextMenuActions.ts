import {subscribeSceneReady} from "../../../core/obr/sdkEvents";
import {isSupportedStatTokenItem} from "./statTokenEligibility";
import OBR from "@owlbear-rodeo/sdk";
import {readGameSystem} from "../../../core/preferences/roomGameSystem";
import {presetsForSystem,STAT_PRESET_TOKEN_TYPES} from "./statPresets";
import type { Item } from "@owlbear-rodeo/sdk";
import { readTokenPlayerAssignment } from "../../../core/tokens/tokenPlayerAssignment";
import type { StatTrackedToken, StatTokenType } from "../statTypes";
import { createTrackersFromPreset } from "./statPresets";
import { readStatTrackerState } from "./statStorage";
import { createTracker } from "./statTrackers";
import { createTrackedToken } from "./statTokens";
import {
  readEmbeddedStatToken,
  readStatTokenLinkMetadata,
} from "./statTokenSceneLinks";
import {
  clearConditionOnlyStatHostMarker,
  isConditionOnlyStatHost,
  writeEmbeddedStatToken,
} from "./statEmbeddedProfileActions";
import { createOrUpdateTokenConditionOverlay } from "./statConditionOverlayObrSync";
import {
  createOrUpdateTokenOverlay,
  deleteTokenOverlay,
} from "./statTokenOverlayObrSync";

function now(): string {
  return new Date().toISOString();
}

async function createTokenForItem(item: Item,tokenType:StatTokenType): Promise<StatTrackedToken> {
  const [state,system]=await Promise.all([readStatTrackerState(),readGameSystem()]);
  const assignment = readTokenPlayerAssignment(item);
  const token = createTrackedToken({
    sourceItemId: item.id,
    name: item.name || "Token",
    tokenType,
    assignedPlayerId: assignment?.playerId,
    assignedPlayerName: assignment?.playerName,
  });
  const existingLink = readStatTokenLinkMetadata(item);
  if (existingLink?.tokenId) token.id = existingLink.tokenId;

  return {
    ...token,
    trackers: createTrackersFromPreset(tokenType, presetsForSystem(state,system)).map(createTracker),
  };
}

// Existing dormant profiles are restored, not reinitialized.
export function needsStatTokenType(item:Item):boolean{
 return !readEmbeddedStatToken(item)||isConditionOnlyStatHost(item);
}
export async function addSceneItemsToStatTracker(items: Item[],tokenType?:StatTokenType): Promise<void> {
  const roomId=OBR.room.id;
  let sceneChanged=false;
  const off=subscribeSceneReady(()=>{sceneChanged=true;});
  const assertCurrent=()=>{if(sceneChanged||OBR.room.id!==roomId)throw Error("statsSceneChanged");};
  try{
    if(await OBR.player.getRole()!=="GM"||!await OBR.scene.isReady())throw Error("statsPermission");
    assertCurrent();
    for (const requested of items) {
      const [item]=await OBR.scene.items.getItems([requested.id]);
      assertCurrent();
      if(!item||!isSupportedStatTokenItem(item))throw Error("statsTokenChanged");
      const embedded = readEmbeddedStatToken(item);
      const conditionOnly = isConditionOnlyStatHost(item);
      if(embedded?.isTracked!==false&&embedded&&!conditionOnly)continue;
      let token: StatTrackedToken;
      if (!embedded||conditionOnly) {
        if(!tokenType||!STAT_PRESET_TOKEN_TYPES.includes(tokenType))throw Error("statsTokenTypeRequired");
        const initialized=await createTokenForItem(item,tokenType);
        assertCurrent();
        token=embedded?{
          ...embedded,tokenType,trackers:initialized.trackers,sourceItemId:item.id,
          assignedPlayerId:initialized.assignedPlayerId??embedded.assignedPlayerId,
          assignedPlayerName:initialized.assignedPlayerName??embedded.assignedPlayerName,
          isTracked:true,updatedAt:now(),
        }:initialized;
      } else {
        const assignment = readTokenPlayerAssignment(item);
        token = {
          ...embedded,
          sourceItemId: item.id,
          assignedPlayerId: assignment?.playerId ?? embedded.assignedPlayerId,
          assignedPlayerName: assignment?.playerName ?? embedded.assignedPlayerName,
          isTracked: true,
          updatedAt: now(),
        };
      }
      assertCurrent();
      const stored = await writeEmbeddedStatToken(item, token, true);
      assertCurrent();
      if (conditionOnly) await clearConditionOnlyStatHostMarker(item.id).catch(() => undefined);
      assertCurrent();
      await createOrUpdateTokenOverlay(stored).catch(() => undefined);
      assertCurrent();
      await createOrUpdateTokenConditionOverlay(stored).catch(() => undefined);
    }
  }finally{off();}
}

export async function removeSceneItemsFromStatTracker(items: Item[]): Promise<void> {
  if(await OBR.player.getRole()!=="GM")throw Error("statsPermission");
  for (const item of items) {
    const embedded = readEmbeddedStatToken(item);
    if (!embedded) continue;

    const stored = await writeEmbeddedStatToken(
      item,
      {
        ...embedded,
        sourceItemId: item.id,
        isTracked: false,
        updatedAt: now(),
      },
      false,
    );

    await deleteTokenOverlay(stored).catch(() => undefined);
    // Les conditions sont indépendantes du Stat Tracker : elles restent
    // visibles et modifiables même lorsque le token n'est plus suivi.
    await createOrUpdateTokenConditionOverlay(stored).catch(() => undefined);
  }
}
