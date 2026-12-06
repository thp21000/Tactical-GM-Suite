import {TOKEN_PLAYER_ASSIGNMENT_METADATA_KEY} from "../../../core/tokens/tokenPlayerAssignment";
import {useI18n} from "../../../i18n";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import OBR, { type Player,type Item } from "@owlbear-rodeo/sdk";
import {
  applyThemeVariables,
  createTgmThemeFromObrTheme,
  fallbackTgmTheme,
} from "../../../core/theme/obrTheme";
import type {
  StatTrackedToken,
  StatTracker,
  StatTrackerInput,
} from "../statTypes";
import { useStatRoomSettings } from "../hooks/useStatRoomSettings";
import { StatTrackerCard } from "../components/StatTrackerCard";
import {applyQuickStatChange} from "../services/statPlayerActions";
import { updateEmbeddedStatToken } from "../services/statEmbeddedProfileActions";
import {
  canViewerEditTracker,
  GM_VIEWER,
  type StatPermissionViewer,
} from "../services/statPermissions";
import { isSupportedStatTokenItem } from "../services/statTokenEligibility";
import { readEmbeddedStatToken,STAT_TOKEN_LINK_METADATA_KEY } from "../services/statTokenSceneLinks";
import { updateTokenTracker } from "../services/statTokens";
import {
  changeTrackerValue,
  toggleTracker,
  updateTracker,
} from "../services/statTrackers";
import "./statTrackerContextMenu.css";

function viewerFromPlayer(player: Player): StatPermissionViewer {
  if (player.role !== "GM") {
    return { role: "player", playerId: player.id, playerName: player.name };
  }
  return GM_VIEWER;
}

export function StatTrackerContextMenuApp() {
  const {t}=useI18n();
  const [token, setToken] = useState<StatTrackedToken | null>(null);
  const [itemId, setItemId] = useState<string | null>(null);
  const [viewer, setViewer] = useState<StatPermissionViewer | null>(null);
  const soundSettings = useStatRoomSettings(viewer !== null);
  const soundPolicy = !viewer || soundSettings.loading || soundSettings.error ? null : soundSettings.settings.soundByTokenType;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedRef=useRef<string|null>(null);
  const profileSignature=useRef<string|null>(null);
  const refreshEpoch=useRef(0);
  const applyItem=useCallback((item:Item|undefined)=>{
    const eligible=item&&isSupportedStatTokenItem(item)?item:undefined;
    const signature=JSON.stringify(eligible?[eligible.id,eligible.visible,eligible.metadata[STAT_TOKEN_LINK_METADATA_KEY],eligible.metadata[TOKEN_PLAYER_ASSIGNMENT_METADATA_KEY]]:null);
    if(signature===profileSignature.current)return;
    profileSignature.current=signature;
    const embedded=eligible?readEmbeddedStatToken(eligible):undefined;
    setItemId(eligible?.id??null);
    setToken(embedded?{...embedded,isHiddenFromPlayers:embedded.isHiddenFromPlayers||eligible?.visible===false}:null);
  },[]);
  const refresh = useCallback(async () => {
    const epoch=++refreshEpoch.current;
    try {
      const selection = await OBR.player.getSelection();
      if(epoch!==refreshEpoch.current)return;
      const selectedItemId=selection?.length===1?selection[0]:undefined;
      selectedRef.current=selectedItemId??null;
      if(!selectedItemId){applyItem(undefined);return;}
      const [item]=await OBR.scene.items.getItems([selectedItemId]);
      if(epoch!==refreshEpoch.current)return;
      applyItem(item);
    } catch {
      setError(t("ui.impossible.de.lire.les.stats.du.token.selectionne"));
    }
  }, [t,applyItem]);

  useEffect(() => {
    let unsubscribePlayer: (() => void) | undefined;
    let unsubscribeItems: (() => void) | undefined;
    let unsubscribeTheme: (() => void) | undefined;
    let mounted = true;

    document.body.classList.add("stat-tracker-context-host");
    applyThemeVariables(fallbackTgmTheme);

    OBR.onReady(() => {
      if (!mounted) return;

      void OBR.theme
        .getTheme()
        .then((obrTheme) => {
          if (mounted) applyThemeVariables(createTgmThemeFromObrTheme(obrTheme));
        })
        .catch(() => applyThemeVariables(fallbackTgmTheme));

      unsubscribeTheme?.();
      unsubscribeTheme = OBR.theme.onChange((obrTheme) => {
        applyThemeVariables(createTgmThemeFromObrTheme(obrTheme));
      });

      void Promise.all([
        OBR.player.getRole(),
        OBR.player.getId().catch(() => undefined),
        OBR.player.getName().catch(() => undefined),
      ]).then(([role, playerId, playerName]) => {
        if (!mounted) return;
        setViewer(
          role === "GM"
            ? GM_VIEWER
            : { role: "player", playerId, playerName },
        );
      });

      void refresh();
      unsubscribePlayer?.();
      unsubscribeItems?.();
      unsubscribePlayer = OBR.player.onChange((player) => {
        setViewer(viewerFromPlayer(player));
        void refresh();
      });
      unsubscribeItems = OBR.scene.items.onChange(items=>{
        const id=selectedRef.current;if(!mounted||!id)return;
        refreshEpoch.current++;
        applyItem(items.find(item=>item.id===id));
      });
    });

    return () => {
      mounted = false;refreshEpoch.current++;
      document.body.classList.remove("stat-tracker-context-host");
      unsubscribePlayer?.();
      unsubscribeItems?.();
      unsubscribeTheme?.();
    };
  }, [refresh,applyItem]);

  const visibleTrackers = useMemo(() => {
    if (!token || !viewer) return [];
    if (viewer.role === "gm") return token.trackers;
    return token.trackers.filter((tracker) =>
      canViewerEditTracker(token, tracker, viewer),
    );
  }, [token, viewer]);

  const mutate = useCallback(
    async (update: (current: StatTrackedToken) => StatTrackedToken) => {
      if (!itemId||!viewer) return;

      setBusy(true);
      setError(null);
      try {
        const updated = await updateEmbeddedStatToken(itemId,current=>{
          return update(current);
        },"tracker");
        if (!updated) {
          setError(t("ui.aucune.configuration.de.stats.n.est.liee.a.ce.token"));
          return;
        }

        setToken(updated);
        // The background observes the persisted profile.
      } catch (cause) {
        setError(
          cause instanceof Error && cause.message==="statsPermission"
            ? t("stats.security.denied") : cause instanceof Error
            ? cause.message
            : t("ui.impossible.de.modifier.les.stats.du.token"),
        );
      } finally {
        setBusy(false);
      }
    },
    [itemId, viewer,t],
  );

  const mutateTracker = useCallback(
    (trackerId: string, update: (tracker: StatTracker) => StatTracker) => {
      void mutate((current) => {
        const currentTracker = current.trackers.find((tracker) => tracker.id === trackerId);
        if (!currentTracker) return current;
        if (
          (!viewer||!canViewerEditTracker(current, currentTracker, viewer))
        ) {
          return current;
        }
        return updateTokenTracker(current, trackerId, update);
      });
    },
    [mutate, viewer],
  );

  if (!itemId || !viewer) {
    return (
      <main className="stat-tracker-context stat-tracker-context--empty">
        <p>{error ?? t("ui.chargement.des.stats")}</p>
      </main>
    );
  }

  if (!token || visibleTrackers.length === 0) {
    return (
      <main className="stat-tracker-context stat-tracker-context--empty">
        <p>
          {error ??
            (viewer.role === "gm"
              ? t("ui.aucun.tracker.configure.pour.ce.token")
              : t("ui.aucun.tracker.modifiable.ne.vous.est.attribue.sur.ce.token"))}
        </p>
      </main>
    );
  }

  const updateTrackerInput = (trackerId: string, input: StatTrackerInput) => {
    mutateTracker(trackerId, (tracker) => viewer.role==="gm"?updateTracker(tracker,input):applyQuickStatChange(tracker,{input}));
  };

  return (
    <main className="stat-tracker-context">
      {error ? <p className="stat-tracker-context__error">{error}</p> : null}

      <div className="stat-tracker-list stat-tracker-context__list">
        {visibleTrackers.map((tracker) => {
          const canEdit =
            !busy &&
            (viewer.role === "gm" || canViewerEditTracker(token, tracker, viewer));

          return (
            <StatTrackerCard
              key={tracker.id}
              soundPolicy={soundPolicy}
              canEdit={canEdit}
              /*
               * Le sous-menu Stats est une interface de changement rapide :
               * aucun menu d'administration, même pour le MJ.
               */
              isGm={false}
              token={token}
              tracker={tracker}
              onChangeValue={(delta) => {
                mutateTracker(tracker.id, (currentTracker) =>
                  changeTrackerValue(currentTracker, delta),
                );
              }}
              onRemove={() => undefined}
              onToggle={() => {
                mutateTracker(tracker.id, (currentTracker) =>
                  toggleTracker(currentTracker),
                );
              }}
              onUpdate={(input) => updateTrackerInput(tracker.id, input)}
            />
          );
        })}
      </div>
    </main>
  );
}
