import {subscribePlayerChange} from "../../../core/obr/sdkEvents";
import { useEffect, useMemo, useState } from "react";
import OBR, { type Player } from "@owlbear-rodeo/sdk";
import { isObrReady } from "../../../core/obr/obrReady";
import { GM_VIEWER, type StatPermissionViewer } from "../services/statPermissions";

function viewerFromPlayer(player: Player): StatPermissionViewer {
  if (player.role !== "GM") {
    return { role: "player", playerId: player.id, playerName: player.name };
  }

  return GM_VIEWER;
}

function getViewerLabel(viewer: StatPermissionViewer): string {
  if (viewer.role === "gm") return "Mode MJ";
  return viewer.playerName ? `Mode joueur · ${viewer.playerName}` : "Mode joueur";
}

export function useStatPermissionViewer(isReady: boolean) {
  const [viewer, setViewer] = useState<StatPermissionViewer>(()=>OBR.isAvailable?{role:"player"}:GM_VIEWER);

  useEffect(() => {
    if (!isReady || !isObrReady()) {
      setViewer(OBR.isAvailable?{role:"player"}:GM_VIEWER);
      return undefined;
    }

    let mounted = true;
    let observedPlayer=false;

    async function loadViewer() {
      try {
        const role = await OBR.player.getRole();
        if (role === "GM") {
          if (mounted&&!observedPlayer) setViewer(GM_VIEWER);
          return;
        }

        const [playerId, playerName] = await Promise.all([
          OBR.player.getId().catch(() => undefined),
          OBR.player.getName().catch(() => undefined),
        ]);

        if (mounted&&!observedPlayer) setViewer({ role: "player", playerId, playerName });
      } catch {
        // Fail closed until the SDK confirms the GM role.
        if (mounted&&!observedPlayer) setViewer({role:"player"});
      }
    }

    void loadViewer();
    const unsubscribe = subscribePlayerChange((player) => {
      if(!mounted)return;
      observedPlayer=true;
      setViewer(viewerFromPlayer(player));
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [isReady]);

  const viewerLabel = useMemo(() => getViewerLabel(viewer), [viewer]);

  return { viewer, isGm: viewer.role === "gm", viewerLabel };
}
