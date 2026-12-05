import { useMemo, useState } from "react";
import { Plus, Search, X, Layers, Settings, List } from "lucide-react";
import { searchStatGroups } from "./services/statPanelSearch";
import { StatConfirmAction } from "./components/StatConfirmAction";
import "./statPanelWorkspace.css";
import type { ObrReadyState } from "../../core/obr/obrReady";
import { useI18n } from "../../i18n";
import { Panel } from "../../shared/components/Panel";
import { StatScrollBoundary } from "./components/StatScrollBoundary";
import { StatPresetManager } from "./components/StatPresetManager";
import { StatRoomSettingsPanel } from "./components/StatRoomSettingsPanel";
import { StatTokenForm } from "./components/StatTokenForm";
import { StatTrackedTokenBlock } from "./components/StatTrackedTokenBlock";
import { StatTrackerEmptyState } from "./components/StatTrackerEmptyState";
import { useStatPermissionViewer } from "./hooks/useStatPermissionViewer";
import { useStatSceneTokenBindings } from "./hooks/useStatSceneTokenBindings";
import { useStatTokenOverlayAutoSync } from "./hooks/useStatTokenOverlayAutoSync";
import { useStatTrackerState } from "./hooks/useStatTrackerState";
import { filterTokensForControlViewer } from "./services/statPermissions";
import type { StatTrackedToken } from "./statTypes";

type Props = {
  obr: ObrReadyState;
};

export function StatTrackerPage({ obr }: Props) {
  const { t } = useI18n();
  const [formOpen, setFormOpen] = useState(false);
  const [view, setView] = useState<"tokens" | "presets" | "settings">("tokens");
  const [query, setQuery] = useState("");
  const stats = useStatTrackerState(obr.isReady);
  const { isGm, viewer } = useStatPermissionViewer(obr.isReady);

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

  useStatTokenOverlayAutoSync({
    enabled: obr.isReady && sceneBindings.sceneReady && isGm,
    tokens: sceneBindings.sceneTokens,
  });

  const activeView = isGm ? view : "tokens";
  const searchedGroups = useMemo(() => searchStatGroups(visibleDisplayGroups, query), [visibleDisplayGroups, query]);
  const count = visibleDisplayGroups.reduce((total, group) => total + group.tokens.length, 0);
  const views = [
    {id: "tokens", label: "Tokens", Icon: List},
    {id: "presets", label: "Presets", Icon: Layers},
    {id: "settings", label: "Réglages", Icon: Settings},
  ] as const;

  return (
    <StatScrollBoundary>
      <header className="stat-workspace__heading">
        <div>
          <h1>Stats</h1>
          <p>{count} {count === 1 ? "token suivi" : "tokens suivis"}</p>
        </div>
        {isGm && activeView === "tokens" ? (
          <button type="button" className="stat-ws-primary" onClick={() => setFormOpen(open => !open)}
            aria-expanded={formOpen}>
            {formOpen ? <X size={15}/> : <Plus size={15}/>} {formOpen ? "Fermer" : "Token"}
          </button>
        ) : null}
      </header>
      {isGm ? (
        <nav className="stat-workspace__nav" aria-label="Sections Stats">
          {views.map(({id, label, Icon}) => (
            <button type="button" key={id} aria-pressed={activeView === id} onClick={() => setView(id)}>
              <Icon size={15} aria-hidden="true"/>{label}
            </button>
          ))}
        </nav>
      ) : null}

      <section hidden={activeView !== "tokens"} className="stat-workspace__view" aria-label="Tokens suivis">
        {isGm && formOpen ? (
          <div className="stat-ws-surface stat-ws-form">
            <h2>Ajouter un token manuellement</h2>
            <StatTokenForm onCancel={() => setFormOpen(false)}
              onSubmit={input => { stats.addToken(input); setFormOpen(false); }} />
          </div>
        ) : null}
        {count > 0 ? (
          <div className="stat-ws-search">
            <Search size={16} aria-hidden="true"/>
            <input aria-label="Rechercher un token" placeholder="Rechercher un token…" value={query}
              onChange={event => setQuery(event.target.value)} />
            {query ? <button type="button" aria-label="Effacer la recherche" onClick={() => setQuery("")}><X size={15}/></button> : null}
          </div>
        ) : null}
        {visibleDisplayGroups.length === 0 ? (
          <StatTrackerEmptyState isGm={isGm}/>
        ) : searchedGroups.length === 0 ? (
          <p className="stat-ws-empty">Aucun token correspondant à cette recherche.</p>
        ) : (
          <div className="stat-list stat-ws-list">
            {searchedGroups.map((group) => (
              <StatTrackedTokenBlock
                key={group.id}
                group={group}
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
        <section className="stat-workspace__view" aria-label="Presets Stats">
          <StatPresetManager presets={stats.presets} onAddTracker={stats.addTrackerToPreset}
            onRemoveTracker={stats.removeTrackerFromPreset} onResetPreset={stats.resetPreset}
            onResetPresets={stats.resetPresets} />
        </section>
      ) : null}
      {isGm && activeView === "settings" ? (
        <section className="stat-workspace__view" aria-label="Réglages Stats">
          <Panel title={t("stats.settings.title")}>
            <StatRoomSettingsPanel enabled={obr.isReady} />
          </Panel>
          <div className="stat-ws-surface stat-ws-danger-zone">
            <h2>Maintenance</h2>
            <p>Réinitialiser les données Stats et retirer les profils liés de la scène active.</p>
            <StatConfirmAction label="Réinitialiser Stats" confirmLabel="Confirmer la réinitialisation"
              onConfirm={stats.resetTracker}/>
          </div>
        </section>
      ) : null}
    </StatScrollBoundary>
  );
}
