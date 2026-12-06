import {usePrivateNotes} from "./hooks/usePrivateNotes";
import {BackupPanel} from "../../shared/components/BackupPanel";
import {useAppPreferences} from "../../core/preferences/AppPreferencesProvider";
import { useStatRoomSettings } from "./hooks/useStatRoomSettings";
import { useMemo } from "react";
import {useRememberedChoice,useRememberedText} from "../../shared/hooks/useRememberedUi";
import { Search, X, Layers, Settings, List } from "lucide-react";
import { searchStatGroups } from "./services/statPanelSearch";
import { StatConfirmAction } from "./components/StatConfirmAction";
import "./statPanelWorkspace.css";
import type { ObrReadyState } from "../../core/obr/obrReady";
import { useI18n } from "../../i18n";
import { Panel } from "../../shared/components/Panel";
import { StatScrollBoundary } from "./components/StatScrollBoundary";
import { StatPresetManager } from "./components/StatPresetManager";
import { StatRoomSettingsPanel } from "./components/StatRoomSettingsPanel";
import { StatTrackedTokenBlock } from "./components/StatTrackedTokenBlock";
import { StatTrackerEmptyState } from "./components/StatTrackerEmptyState";
import { useStatPermissionViewer } from "./hooks/useStatPermissionViewer";
import { useStatSceneTokenBindings } from "./hooks/useStatSceneTokenBindings";
import { useStatTrackerState } from "./hooks/useStatTrackerState";
import { filterTokensForControlViewer } from "./services/statPermissions";
import type { StatTrackedToken } from "./statTypes";

type Props = {
  obr: ObrReadyState;
};

export function StatTrackerPage({ obr }: Props) {
  const {gameSystem}=useAppPreferences();
  const { t } = useI18n();
  const [view, setView] = useRememberedChoice<"tokens" | "presets" | "settings">("stats/view","tokens",["tokens","presets","settings"]);
  const [query, setQuery] = useRememberedText("stats/search");
  const stats = useStatTrackerState(obr.isReady);
  const soundSettings = useStatRoomSettings(obr.isReady);
  const soundPolicy = soundSettings.loading || soundSettings.error || !obr.isReady ? null : soundSettings.settings.soundByTokenType;
  const { isGm, viewer } = useStatPermissionViewer(obr.isReady);
  const privateNotes=usePrivateNotes(isGm&&obr.isReady);

  const sceneBindings = useStatSceneTokenBindings({
    enabled: obr.isReady,
    isGm,
    tokens: stats.tokens,
    onSceneItems: stats.hydrateSceneItems,
  });

  const sceneTokensByCanonicalId = useMemo(() => {
    const result = new Map<string, StatTrackedToken[]>();
    for (const token of sceneBindings.sceneTokens) {
      const existing = result.get(token.id) ?? [];
      existing.push(token);
      result.set(token.id, existing);
    }
    return result;
  }, [sceneBindings.sceneTokens]);

  const visibleDisplayGroups = useMemo(
    () =>
      stats.displayGroups
        .map((group) => ({
          ...group,
          tokens: filterTokensForControlViewer(
            group.tokens.flatMap(
              (token) => sceneTokensByCanonicalId.get(token.id) ?? [],
            ),
            viewer,
          ),
        }))
        .filter((group) => group.tokens.length > 0),
    [sceneTokensByCanonicalId, stats.displayGroups, viewer],
  );

  // The permanent background is the single automatic Stat Dock renderer.
  const activeView = isGm ? view : "tokens";
  const searchedGroups = useMemo(() => searchStatGroups(visibleDisplayGroups, query, sceneBindings.assignmentLabels), [visibleDisplayGroups, query, sceneBindings.assignmentLabels]);
  const views = [
    {id: "tokens", label: t("stats.tabs.tokens"), Icon: List},
    {id: "presets", label: t("stats.tabs.presets"), Icon: Layers},
    {id: "settings", label: t("stats.tabs.settings"), Icon: Settings},
  ] as const;

  return (
    <StatScrollBoundary view={activeView}>
      <header className="stat-workspace__heading"><h1>{t("dashboard.nav.stats")}</h1></header>
      {stats.storageError?<p role="alert">{t("stats.localModels.error")} <button type="button" onClick={()=>window.location.reload()}>{t("backup.reload")}</button></p>:null}
      {isGm ? (
        <nav className="stat-workspace__nav" aria-label={t("ui.sections.stats")}>
          {views.map(({id, label, Icon}) => (
            <button type="button" key={id} aria-pressed={activeView === id} onClick={() => setView(id)}>
              <Icon size={15} aria-hidden="true"/>{label}
            </button>
          ))}
        </nav>
      ) : null}

      <section hidden={activeView !== "tokens"} className="stat-workspace__view" aria-label={t("ui.tokens.suivis")}>
        {visibleDisplayGroups.length > 0 ? (
          <div className="stat-ws-search">
            <Search size={16} aria-hidden="true"/>
            <input aria-label={t("ui.rechercher.un.token")} placeholder={t("ui.rechercher.un.token.44y4zv")} value={query}
              onChange={event => setQuery(event.target.value)} />
            {query ? <button type="button" aria-label={t("ui.effacer.la.recherche")} onClick={() => setQuery("")}><X size={15}/></button> : null}
          </div>
        ) : null}
        {visibleDisplayGroups.length === 0 ? (
          <StatTrackerEmptyState isGm={isGm}/>
        ) : searchedGroups.length === 0 ? (
          <p className="stat-ws-empty">{t("ui.aucun.token.correspondant.a.cette.recherche")}</p>
        ) : (
          <div className="stat-list stat-ws-list">
            {searchedGroups.map((group) => (
              <StatTrackedTokenBlock
                key={group.id}
                group={group}
                assignmentLabels={sceneBindings.assignmentLabels}
                soundPolicy={soundPolicy}
                privateNotes={privateNotes}
                isGm={isGm}
                viewer={viewer}
                onAddTracker={stats.addTracker}
                onApplyPreset={stats.applyPresetToToken}
                onChangeTrackerValue={stats.changeTrackerValue}
                onRemoveToken={stats.removeToken}
                onRemoveTracker={stats.removeTracker}
                onMoveTracker={isGm ? stats.moveTracker : undefined}
                onToggleTracker={stats.toggleTracker}
                onUpdateToken={stats.updateToken}
                onUpdateTracker={stats.updateTracker}
              />
            ))}
          </div>
        )}
      </section>
      {isGm && activeView === "presets" ? (
        <section className="stat-workspace__view" aria-label={t("ui.presets.stats")}>
          <p>{t("stats.localModels.help")}</p>
          {stats.storageReady&&!stats.storageError?<StatPresetManager key={gameSystem} presets={stats.presets} onAddTracker={stats.addTrackerToPreset}
            onUpdateTracker={stats.updateTrackerInPreset} onRemoveTracker={stats.removeTrackerFromPreset} onResetPreset={stats.resetPreset}
            onResetPresets={stats.resetPresets} />:null}
        </section>
      ) : null}
      {isGm && activeView === "settings" ? (
        <section className="stat-workspace__view" aria-label={t("ui.reglages.stats")}>
          <BackupPanel scope="stats"/>
          <Panel title={t("stats.settings.title")}>
            <StatRoomSettingsPanel enabled={obr.isReady} />
          </Panel>
          <div className="stat-ws-surface stat-ws-danger-zone">
            <h2>{t("ui.maintenance")}</h2>
            <p>{t("ui.reinitialiser.les.donnees.stats.et.retirer.les.profils.lies.de.la.scene.active")}</p>
            <StatConfirmAction label={t("ui.reinitialiser.stats")} confirmLabel={t("ui.confirmer.la.reinitialisation")}
              onConfirm={stats.resetTracker}/>
          </div>
        </section>
      ) : null}
    </StatScrollBoundary>
  );
}
