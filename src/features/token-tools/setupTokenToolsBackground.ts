import {subscribeSceneReady} from "../../core/obr/sdkEvents";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import OBR, { type Item } from "@owlbear-rodeo/sdk";
import {
  getTacticalTokenContextKeyFilters,
  isSupportedTacticalTokenItem,
} from "../../core/tokens/tokenEligibility";
import { ensureCoreAssignmentForStatToken } from "./tokenPlayerAssignmentIntegration";
import { TOKEN_TOOLS_CONTEXT_MENU_ID } from "./tokenToolsConstants";

function getTokenToolsUrl(): string {
  const url = new URL(import.meta.env.BASE_URL, window.location.origin);
  url.searchParams.set("view", "token-tools");
  return url.href;
}

async function syncAssignmentsForItems(items: Item[]): Promise<void> {
  try {
    if ((await OBR.player.getRole()) !== "GM") return;

    for (const item of items) {
      if (!isSupportedTacticalTokenItem(item)) continue;
      await ensureCoreAssignmentForStatToken(item).catch(() => undefined);
    }
  } catch {
    // L'assignation transversale ne doit jamais bloquer le background Owlbear.
  }
}

async function syncCurrentSceneAssignments(): Promise<void> {
  try {
    if (!(await OBR.scene.isReady())) return;
    await syncAssignmentsForItems(await OBR.scene.items.getItems());
  } catch {
    // Une scène en transition sera resynchronisée au prochain événement ready.
  }
}

export function setupTokenToolsBackground(): () => void {
  let unsubscribeSceneReady: (() => void) | undefined;
  let offStorage: (()=>void)|undefined,closed=false;
  let registered:boolean|undefined,menuQueue=Promise.resolve();

  OBR.onReady(() => {
    const iconUrl = `${import.meta.env.BASE_URL}icon.svg`;

    const refreshMenu=()=>{menuQueue=menuQueue.catch(()=>undefined).then(async()=>{
      const vision=readPreferences().moduleStates[MODULE_IDS.VISION]===true;
      if(closed||registered===vision)return;
      await OBR.contextMenu.remove(TOKEN_TOOLS_CONTEXT_MENU_ID).catch(()=>undefined);
      if(closed)return;
      await OBR.contextMenu.create({
      id: TOKEN_TOOLS_CONTEXT_MENU_ID,
      icons: [
        {
          icon: iconUrl,
          label: "Tactical GM Suite",
          filter: {
            min: 1,
            max: vision ? 100 : 1,
            roles: ["GM"],
            every: getTacticalTokenContextKeyFilters(),
          },
        },
      ],
      embed: {
        url: getTokenToolsUrl(),
        height: 385,
      },
      onClick: () => undefined,
    });
    registered=vision;
    }).catch(error=>console.warn("[TGM token menu]",error));};
    refreshMenu();
    const storage=(event:StorageEvent)=>{if(event.key===null||event.key===STORAGE_KEYS.PREFERENCES)refreshMenu();};
    window.addEventListener("storage",storage);offStorage=()=>window.removeEventListener("storage",storage);

    // L'ancienne assignation Stats -> Core est une migration de scène, pas une
    // synchronisation continue. Écouter chaque changement d'item ici provoquait
    // des écritures/rafraîchissements parasites pendant qu'un ContextMenuEmbed
    // était ouvert, ce qui pouvait faire disparaître puis réapparaître le sous-menu.
    void syncCurrentSceneAssignments();

    unsubscribeSceneReady?.();
    unsubscribeSceneReady = subscribeSceneReady((ready) => {
      if (ready) void syncCurrentSceneAssignments();
    });
  });

  return () => {
    closed=true;offStorage?.();unsubscribeSceneReady?.();
    void menuQueue.finally(()=>OBR.contextMenu.remove(TOKEN_TOOLS_CONTEXT_MENU_ID).catch(()=>undefined));
  };
}
