import {preserveConditionTextReferences} from "./statConditionPrivateText";
import {PRIVATE_NOTE_KEY,readPrivateNoteRef} from "./statPrivateNoteModel";
import {assertPlayerStatMutation,type StatMutationKind} from "./statMutationPolicy";
import {getStatRoomSettings} from "./statRoomSettings";
import {GM_VIEWER,type StatPermissionViewer} from "./statPermissions";
import {isSupportedStatTokenItem} from "./statTokenEligibility";
import OBR, { type Item } from "@owlbear-rodeo/sdk";
import { EXTENSION_ID } from "../../../core/constants/ids";
import { readTokenPlayerAssignment } from "../../../core/tokens/tokenPlayerAssignment";
import type { StatTrackedToken, StatTracker } from "../statTypes";
import { createTrackedToken } from "./statTokens";
import {
  STAT_TOKEN_LINK_KIND,
  STAT_TOKEN_LINK_METADATA_KEY,
  STAT_TOKEN_PROFILE_VERSION,
  hasPlayerEditableTrackers,
  readEmbeddedStatToken,
  readStatTokenLinkMetadata,
  type StatTokenLinkMetadata,
  type StatTokenProfileMetadata,
} from "./statTokenSceneLinks";

export const STAT_CONDITION_ONLY_HOST_METADATA_KEY = `${EXTENSION_ID}/stats-condition-host`;

function serializeTracker(tracker: StatTracker): StatTracker {
  const copy = { ...tracker };
  delete copy.skinId;
  return copy;
}

function serializeProfile(token: StatTrackedToken): StatTokenProfileMetadata {
  return {
    version: STAT_TOKEN_PROFILE_VERSION,
    name: token.name,
    tokenType: token.tokenType,
    trackers: token.trackers.map(serializeTracker),
    conditions: token.conditions,
    groupId: token.groupId,
    assignedPlayerId: token.assignedPlayerId,
    assignedPlayerName: token.assignedPlayerName,
    notes: token.notes,
    isHiddenFromPlayers: token.isHiddenFromPlayers,
    showNameOnToken: token.showNameOnToken === true,
    createdAt: token.createdAt,
    updatedAt: token.updatedAt,
  };
}

export function createEmbeddedStatTokenMetadata(
  token: StatTrackedToken,
  tracked = token.isTracked !== false,
): StatTokenLinkMetadata {
  return {
    kind: STAT_TOKEN_LINK_KIND,
    tokenId: token.id,
    tracked,
    playerEditable: hasPlayerEditableTrackers(token),
    assignedPlayerId: token.assignedPlayerId,
    profile: serializeProfile(token),
  };
}

export function isConditionOnlyStatHost(item: Pick<Item, "metadata">): boolean {
  return item.metadata?.[STAT_CONDITION_ONLY_HOST_METADATA_KEY] === true;
}

export async function clearConditionOnlyStatHostMarker(itemId: string): Promise<void> {
  if(await OBR.player.getRole()!=="GM")throw Error("statsPermission");
  await OBR.scene.items.updateItems([itemId], (drafts) => {
    const [draft] = drafts;
    if (!draft) return;
    delete draft.metadata[STAT_CONDITION_ONLY_HOST_METADATA_KEY];
  });
}

export async function writeEmbeddedStatToken(
  item: Item,
  token: StatTrackedToken,
  tracked = token.isTracked !== false,
): Promise<StatTrackedToken> {
  if(await OBR.player.getRole()!=="GM"||!isSupportedStatTokenItem(item))throw Error("statsPermission");
  const nextToken: StatTrackedToken = {
    ...token,
    sourceItemId: item.id,
    isTracked: tracked,
    isItemMetadataSynced: true,
  };

  await OBR.scene.items.updateItems([item], (drafts) => {
    const [draft] = drafts;
    if (!draft) return;
    draft.metadata[STAT_TOKEN_LINK_METADATA_KEY] = JSON.parse(JSON.stringify(createEmbeddedStatTokenMetadata({...nextToken,conditions:preserveConditionTextReferences(nextToken.conditions,readStatTokenLinkMetadata(draft)?.profile?.conditions),notes:readStatTokenLinkMetadata(draft)?.profile?.notes??(readPrivateNoteRef(draft.metadata[PRIVATE_NOTE_KEY])?undefined:nextToken.notes)},tracked)));
  });

  return nextToken;
}

async function mutationViewer(kind?:StatMutationKind):Promise<StatPermissionViewer>{
 const [role,id]=await Promise.all([OBR.player.getRole(),OBR.player.getId()]);
 if(role==="GM")return GM_VIEWER;
 if(role!=="PLAYER"||!id||!kind||kind==="condition"&&!(await getStatRoomSettings()).allowPlayerConditions)throw Error("statsPermission");
 return {role:"player",playerId:id};
}
function permittedUpdate(item:Item,token:StatTrackedToken,update:(token:StatTrackedToken)=>StatTrackedToken,viewer:StatPermissionViewer,kind?:StatMutationKind){
 if(!isSupportedStatTokenItem(item)||viewer.role!=="gm"&&(item.visible===false||token.isHiddenFromPlayers))throw Error("statsPermission");
 const next=update(token);
 if(viewer.role!=="gm"){if(!kind)throw Error("statsPermission");assertPlayerStatMutation(token,next,viewer,kind);}
 return next;
}
export async function updateEmbeddedStatToken(
  itemId: string,
  update: (token: StatTrackedToken) => StatTrackedToken,
  kind?:StatMutationKind,
): Promise<StatTrackedToken | undefined> {
  const viewer=await mutationViewer(kind);
  let updated:StatTrackedToken|undefined;
  await OBR.scene.items.updateItems([itemId],drafts=>{
    const item=drafts[0];
    const current=item&&readEmbeddedStatToken(item);
    if(!current)return;
    const next=permittedUpdate(item,current,update,viewer,kind);
    if(next===current){updated=current;return;}
    updated={...next,sourceItemId:item.id,isItemMetadataSynced:true,updatedAt:new Date(Math.max(Date.now(),Date.parse(current.updatedAt)+1||0)).toISOString()};
    item.metadata[STAT_TOKEN_LINK_METADATA_KEY]=JSON.parse(JSON.stringify(createEmbeddedStatTokenMetadata(updated)));
  });
  return updated;
}

/**
 * Conditions and Stat Tracker are independent features.
 *
 * A token that has never been added to the Stat Tracker can still receive
 * conditions. In that case we create a lightweight dormant profile only to
 * persist the condition data on the Owlbear item. The marker lets the Stat
 * Tracker know that it must still initialise its normal preset the first time
 * the token is actually added to the tracker.
 */
export async function updateOrCreateEmbeddedConditionToken(
  itemId: string,
  update: (token: StatTrackedToken) => StatTrackedToken,
): Promise<StatTrackedToken | undefined> {
  const viewer=await mutationViewer("condition");
  const [item] = await OBR.scene.items.getItems([itemId]);
  if (!item) return undefined;
  if(!isSupportedStatTokenItem(item)||viewer.role!=="gm"&&item.visible===false)throw Error("statsPermission");

  const current = readEmbeddedStatToken(item);
  if (current) {
    return updateEmbeddedStatToken(itemId,update,"condition");
  }

  const assignment = readTokenPlayerAssignment(item);
  const host: StatTrackedToken = {
    ...createTrackedToken({
      sourceItemId: item.id,
      name: item.name || "Token",
      tokenType: "enemy",
      assignedPlayerId: assignment?.playerId,
      assignedPlayerName: assignment?.playerName,
    }),
    trackers: [],
    conditions: [],
    isTracked: false,
  };
  const updated: StatTrackedToken = {
    ...permittedUpdate(item,host,update,viewer,"condition"),
    sourceItemId: item.id,
    isTracked: false,
    isItemMetadataSynced: true,
  };

  await OBR.scene.items.updateItems([item], (drafts) => {
    const [draft] = drafts;
    if (!draft) return;
    if(readEmbeddedStatToken(draft))throw Error("statsPermission");
    if(viewer.role!=="gm"&&draft.visible===false)throw Error("statsPermission");
    draft.metadata[STAT_TOKEN_LINK_METADATA_KEY] = JSON.parse(JSON.stringify(createEmbeddedStatTokenMetadata(updated,false)));
    draft.metadata[STAT_CONDITION_ONLY_HOST_METADATA_KEY] = true;
  });

  return updated;
}
