import {setupRoomStatsCompaction} from "../services/statRoomCompactionBackground";
import {subscribePlayerChange,subscribeSceneReady} from "../../../core/obr/sdkEvents";
import {setupPrivateNoteMigration} from "../services/statPrivateNoteBackground";
import {readPreferences} from "../../../core/storage/preferences";
import {MODULE_IDS,STORAGE_KEYS} from "../../../core/constants/ids";
import {translate} from "../../../i18n/translate";
import OBR from "@owlbear-rodeo/sdk";
import { TOKEN_PLAYER_ASSIGNMENT_METADATA_KEY } from "../../../core/tokens/tokenPlayerAssignment";
import {
  STAT_CONDITION_CONTEXT_MENU_ID,
  STAT_STATS_CONTEXT_MENU_ID,
} from "../statConstants";
import { setupTrackerSoundReceiver } from "../services/statTrackerSounds";
import {watchLocalModule} from "../../../core/modules/localModuleBackground";
import { setupStatConditionInitiativeSync } from "../services/statConditionInitiativeSync";
import { setupStatConditionOverlayAutoSync } from "../services/statConditionOverlayAutoSync";
import { createEmbeddedStatTokenMetadata } from "../services/statEmbeddedProfileActions";
import {
  getStatRoomSettings,
  subscribeToStatRoomSettings,
} from "../services/statRoomSettings";
import { getStatTokenContextKeyFilters } from "../services/statTokenEligibility";
import { setupStatDockAutoSync } from "../services/statDockAutoSync";
import {
  hasPlayerEditableTrackers,
  readEmbeddedStatToken,
  readStatTokenLinkMetadata,
  STAT_TOKEN_LINK_METADATA_KEY,
} from "../services/statTokenSceneLinks";

function getExtensionUrl(view: string): string {
  return new URL(
    `${import.meta.env.BASE_URL}?view=${encodeURIComponent(view)}`,
    window.location.origin,
  ).href;
}

async function syncCurrentScenePlayerEditMetadata(): Promise<void> {
  try {
    if (!(await OBR.scene.isReady())) return;
    if ((await OBR.player.getRole()) !== "GM") return;

    const items = await OBR.scene.items.getItems();
    const targets = items.filter((item) => {
      const token = readEmbeddedStatToken(item);
      if (!token) return false;
      const link = readStatTokenLinkMetadata(item);
      return link?.playerEditable !== hasPlayerEditableTrackers(token);
    });

    if (targets.length === 0) return;

    await OBR.scene.items.updateItems(targets, (drafts) => {
      for (const draft of drafts) {
        const token = readEmbeddedStatToken(draft);
        if (!token) continue;
        draft.metadata[STAT_TOKEN_LINK_METADATA_KEY] = createEmbeddedStatTokenMetadata(
          token,
          token.isTracked !== false,
        );
      }
    });
  } catch {
    // La synchronisation des résumés ne doit jamais empêcher le reste du background.
  }
}

async function registerStatsQuickContextMenu(
  iconUrl: string,
  tokenFilters: ReturnType<typeof getStatTokenContextKeyFilters>,
): Promise<void> {
  const role = await OBR.player.getRole();

  if (role === "GM") {
    await OBR.contextMenu.create({
      id: STAT_STATS_CONTEXT_MENU_ID,
      icons: [
        {
          icon: iconUrl,
          label: translate(readPreferences().language,"stats.menu.stats"),
          filter: {
            min: 1,
            max: 1,
            roles: ["GM"],
            every: tokenFilters,
          },
        },
      ],
      embed: {
        url: getExtensionUrl("stats-trackers"),
        height: 500,
      },
      onClick: () => undefined,
    });
    return;
  }

  const playerId = await OBR.player.getId();
  if (!playerId) return;

  await OBR.contextMenu.create({
    id: STAT_STATS_CONTEXT_MENU_ID,
    icons: [
      {
        icon: iconUrl,
        label: translate(readPreferences().language,"stats.menu.stats"),
        filter: {
          min: 1,
          max: 1,
          roles: ["PLAYER"],
          every: [
            ...tokenFilters,
            {
              key: ["metadata", STAT_TOKEN_LINK_METADATA_KEY, "tracked"],
              value: true,
            },
            {
              key: ["metadata", TOKEN_PLAYER_ASSIGNMENT_METADATA_KEY, "playerId"],
              value: playerId,
            },
          ],
        },
      },
    ],
    embed: {
      url: getExtensionUrl("stats-trackers"),
      height: 500,
    },
    onClick: () => undefined,
  });
}

/**
 * Enregistre le menu Conditions uniquement lorsque son état d'accès change.
 *
 * `OBR.room.onMetadataChange` est global à toute la room : Initiative et d'autres
 * modules peuvent donc le déclencher très souvent. Supprimer/recréer un Context
 * Menu à chaque événement force Owlbear à reconstruire le menu clic droit et
 * fait clignoter les `ContextMenuEmbed` voisins. La signature évite toute écriture
 * Context Menu tant que rôle + autorisation restent identiques.
 */
async function syncConditionContextMenu(
  conditionIconUrl: string,
  tokenFilters: ReturnType<typeof getStatTokenContextKeyFilters>,
  previousSignature: string | undefined,
): Promise<string> {
  if(!readPreferences().moduleStates[MODULE_IDS.STATS]){
    if(previousSignature!=="disabled")await OBR.contextMenu.remove(STAT_CONDITION_CONTEXT_MENU_ID).catch(()=>undefined);
    return "disabled";
  }
  const [role, roomSettings] = await Promise.all([
    OBR.player.getRole(),
    getStatRoomSettings(),
  ]);
  const allowed = readPreferences().moduleStates[MODULE_IDS.STATS]&&(role === "GM" || roomSettings.allowPlayerConditions);
  const signature = `${role}:${allowed ? "allowed" : "blocked"}:${readPreferences().language}`;

  if (signature === previousSignature) return signature;

  await OBR.contextMenu.remove(STAT_CONDITION_CONTEXT_MENU_ID).catch(() => undefined);
  if (!allowed) return signature;

  await OBR.contextMenu.create({
    id: STAT_CONDITION_CONTEXT_MENU_ID,
    icons: [
      {
        icon: conditionIconUrl,
        label: translate(readPreferences().language,"stats.menu.conditions"),
        filter: {
          min: 1,
          max: 1,
          roles: [role],
          every: tokenFilters,
        },
      },
    ],
    embed: {
      url: getExtensionUrl("stats-conditions"),
      height: 500,
    },
    onClick: () => undefined,
  });

  return signature;
}

export function setupStatBackground(): () => void {
  let unsubscribePrivateNotes:(()=>void)|undefined;
  let unsubscribeRoomCompaction:(()=>void)|undefined;
  let unsubscribeSoundReceiver: (() => void) | undefined;
  let unsubscribeSceneReady: (() => void) | undefined;
  let unsubscribeInitiativeSync: (() => void) | undefined;
  let unsubscribeConditionOverlaySync: (() => void) | undefined;
  let unsubscribeDockSync: (() => void) | undefined;
  let unsubscribeRoomSettings: (() => void) | undefined;
  let conditionMenuSignature: string | undefined;
  let unsubscribeStatsMenuPlayer:(()=>void)|undefined;
  let statsMenuSignature="";
  let offLanguage:(()=>void)|undefined;
  let statsMenuQueue:Promise<void>=Promise.resolve();
  let conditionMenuSyncQueue: Promise<void> = Promise.resolve();

  OBR.onReady(() => {
    const iconUrl = new URL(import.meta.env.BASE_URL+"icon.svg",window.location.origin).href;
    const conditionIconUrl = `${import.meta.env.BASE_URL}condition.svg`;
    const tokenFilters = getStatTokenContextKeyFilters();

    const requestConditionMenuSync = () => {
      conditionMenuSyncQueue = conditionMenuSyncQueue
        .then(async () => {
          conditionMenuSignature = await syncConditionContextMenu(
            conditionIconUrl,
            tokenFilters,
            conditionMenuSignature,
          );
        })
        .catch(() => undefined);
    };

    // Every client, including Cast, receives sounds without opening the panel.
    unsubscribePrivateNotes?.();unsubscribePrivateNotes=setupPrivateNoteMigration();
    unsubscribeRoomCompaction?.();unsubscribeRoomCompaction=setupRoomStatsCompaction();
    unsubscribeSoundReceiver?.();
    unsubscribeSoundReceiver = watchLocalModule(MODULE_IDS.STATS,setupTrackerSoundReceiver);

    // Images load when used; never warm the entire original library at startup.
    unsubscribeDockSync?.();
    unsubscribeDockSync = setupStatDockAutoSync();

    // Ajouter/Retirer du Stat Tracker vit désormais dans le menu Tactical GM Suite.
    const requestStatsMenu=()=>{
      statsMenuQueue=statsMenuQueue.catch(()=>undefined).then(async()=>{
        if(!readPreferences().moduleStates[MODULE_IDS.STATS]){
          if(statsMenuSignature!=="disabled")await OBR.contextMenu.remove(STAT_STATS_CONTEXT_MENU_ID).catch(()=>undefined);
          statsMenuSignature="disabled";return;
        }
        const [role,id]=await Promise.all([OBR.player.getRole(),OBR.player.getId()]);
        const signature=role+":"+id+":"+readPreferences().language;
        if(signature===statsMenuSignature)return;
        await OBR.contextMenu.remove(STAT_STATS_CONTEXT_MENU_ID).catch(()=>undefined);
        if(readPreferences().moduleStates[MODULE_IDS.STATS])await registerStatsQuickContextMenu(iconUrl,tokenFilters);
        statsMenuSignature=signature;
      }).catch(error=>console.warn("[Stats quick menu]",error));
    };
    requestStatsMenu();
    unsubscribeStatsMenuPlayer?.();
    let menuPlayerSignature:string|undefined;
    unsubscribeStatsMenuPlayer=subscribePlayerChange(player=>{
      const signature=JSON.stringify([player.id,player.role]);
      if(signature===menuPlayerSignature)return;
      menuPlayerSignature=signature;
      requestStatsMenu();requestConditionMenuSync();
    });
    requestConditionMenuSync();
    offLanguage?.();
    let menuPreferences=JSON.stringify([readPreferences().language,readPreferences().moduleStates[MODULE_IDS.STATS]]);
    const languageChanged=(event:StorageEvent)=>{
      if(event.key!==null&&event.key!==STORAGE_KEYS.PREFERENCES)return;
      const prefs=readPreferences(),next=JSON.stringify([prefs.language,prefs.moduleStates[MODULE_IDS.STATS]]);
      if(next===menuPreferences)return;
      menuPreferences=next;requestStatsMenu();requestConditionMenuSync();
    };
    window.addEventListener("storage",languageChanged);offLanguage=()=>window.removeEventListener("storage",languageChanged);

    unsubscribeRoomSettings?.();
    let previousAccess:boolean|undefined;
    unsubscribeRoomSettings = subscribeToStatRoomSettings(settings => {
      if(settings.allowPlayerConditions===previousAccess)return;
      previousAccess=settings.allowPlayerConditions;
      requestConditionMenuSync();
    });
    void syncCurrentScenePlayerEditMetadata();

    unsubscribeInitiativeSync?.();
    unsubscribeInitiativeSync = setupStatConditionInitiativeSync();

    unsubscribeConditionOverlaySync?.();
    unsubscribeConditionOverlaySync = setupStatConditionOverlayAutoSync();

    unsubscribeSceneReady?.();
    unsubscribeSceneReady = subscribeSceneReady((ready) => {
      if (!ready) return;
      void syncCurrentScenePlayerEditMetadata();
    });
  });

  return () => {
    unsubscribePrivateNotes?.();
    unsubscribeRoomCompaction?.();
    unsubscribeSoundReceiver?.();
    offLanguage?.();
    unsubscribeStatsMenuPlayer?.();
    statsMenuSignature="";
    unsubscribeSceneReady?.();
    unsubscribeInitiativeSync?.();
    unsubscribeConditionOverlaySync?.();
    unsubscribeDockSync?.();
    unsubscribeRoomSettings?.();
    conditionMenuSignature = undefined;
    void OBR.contextMenu.remove(STAT_STATS_CONTEXT_MENU_ID);
    void OBR.contextMenu.remove(STAT_CONDITION_CONTEXT_MENU_ID);
  };
}
