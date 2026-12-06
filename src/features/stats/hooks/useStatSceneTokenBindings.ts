import {subscribeSceneReady,subscribeSceneItems} from "../../../core/obr/sdkEvents";
import {PRIVATE_NOTE_KEY} from "../services/statPrivateNoteModel";
import { useEffect, useMemo, useState } from "react";
import OBR, { type Item } from "@owlbear-rodeo/sdk";
import type { StatTrackedToken } from "../statTypes";
import { TOKEN_PLAYER_ASSIGNMENT_METADATA_KEY, readTokenPlayerAssignment } from "../../../core/tokens/tokenPlayerAssignment";
import { formatStatAssignment } from "../services/statPanelSearch";
import {
  ensureCurrentSceneStatTokenLinks,
  getSceneStatTokenInstances,
  STAT_TOKEN_LINK_METADATA_KEY,
} from "../services/statTokenSceneLinks";

import { isSupportedStatTokenItem } from "../services/statTokenEligibility";
import { preserveRecordOrder } from "../services/statUiStability";

type Options = {
  enabled: boolean;
  isGm: boolean;
  tokens: StatTrackedToken[];
  onSceneItems: (items: Item[]) => void;
};

export function useStatSceneTokenBindings({
  enabled,
  isGm,
  tokens,
  onSceneItems,
}: Options) {
  const [items, setItems] = useState<Item[]>([]);
  const [sceneReady, setSceneReady] = useState(false);

  useEffect(() => {
    if (!enabled || !OBR.isAvailable) {
      setItems([]);
      setSceneReady(false);
      onSceneItems([]);
      return undefined;
    }

    let mounted = true;

    let previous: Item[] = [];
    let previousSignature: string | undefined;
    const applyItems = (nextItems: Item[]) => {
      if (!mounted) return;
      // Only actual source tokens and their embedded profiles matter here.
      // Overlay add/delete and token movement must not rehydrate the UI.
      const relevant = preserveRecordOrder(previous, nextItems.filter(item =>
        isSupportedStatTokenItem(item) || Boolean(item.metadata?.[STAT_TOKEN_LINK_METADATA_KEY])));
      const signature = JSON.stringify(relevant.map(item => [
        item.id, item.visible, item.metadata[PRIVATE_NOTE_KEY], item.metadata?.[STAT_TOKEN_LINK_METADATA_KEY], item.metadata?.[TOKEN_PLAYER_ASSIGNMENT_METADATA_KEY],
      ]));
      if (signature === previousSignature) return;
      previousSignature = signature;
      previous = relevant;
      setItems(relevant);
      onSceneItems(relevant);
    };

    const refresh = async () => {
      try {
        const ready = await OBR.scene.isReady();
        if (!mounted) return;
        setSceneReady(ready);
        if (!ready) {
          applyItems([]);
          return;
        }

        const nextItems = await OBR.scene.items.getItems();
        applyItems(nextItems);
      } catch (error) {
        // A temporary SDK read failure is not a scene change. Keep the UI.
        if (mounted) console.warn("[Tactical GM Suite / Stats scene]", error);
      }
    };

    void refresh();

    const unsubscribeItems = subscribeSceneItems((nextItems) => {
      if (!mounted) return;
      applyItems(nextItems);
      setSceneReady(true);
    });

    const unsubscribeReady = subscribeSceneReady((ready) => {
      if (!mounted) return;
      setSceneReady(ready);
      if (!ready) {
        applyItems([]);
        return;
      }
      void refresh();
    });

    return () => {
      mounted = false;
      unsubscribeItems();
      unsubscribeReady();
    };
  }, [enabled, onSceneItems]);

  useEffect(() => {
    if (!enabled || !isGm || !sceneReady) return;
    void ensureCurrentSceneStatTokenLinks(tokens, items).catch(() => undefined);
  }, [enabled, isGm, items, sceneReady, tokens]);

  const sceneTokens = useMemo(
    () => getSceneStatTokenInstances(tokens, items),
    [items, tokens],
  );

  const assignmentLabels = useMemo(() => {
    const labels = new Map<string, string>();
    for (const item of items) {
      const assignment = readTokenPlayerAssignment(item);
      // An explicitly empty Core assignment is authoritative (MJ), even if
      // the compatibility profile still contains a previous player.
      if (assignment) labels.set(item.id, formatStatAssignment(assignment.playerName, assignment.playerId));
    }
    return labels;
  }, [items]);

  return {
    sceneReady,
    sceneTokens,
    assignmentLabels,
    sceneItemCount: items.length,
  };
}
