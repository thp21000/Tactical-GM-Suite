import { APP_VERSION, APP_COMMIT, APP_COMMIT_SHORT } from "../../core/constants/version";
import { MODULE_IDS } from "../../core/constants/ids";
import { moduleRegistry } from "../../core/modules/moduleRegistry";
import {
  countEnabledModules,
  type ModuleStateMap,
} from "../../core/modules/moduleState";
import type { ObrReadyState } from "../../core/obr/obrReady";
import { Badge } from "../../shared/components/Badge";
import { Panel } from "../../shared/components/Panel";
import { StatDashboardOverview } from "../stats/StatDashboardOverview";

type DashboardPageProps = {
  obr: ObrReadyState;
  moduleStates: ModuleStateMap;
};

export function DashboardPage({ obr, moduleStates }: DashboardPageProps) {
  const previewModules = moduleRegistry.slice(0, 4);

  return (
    <div className="stack">
      <Panel>
        <div className="hero">
          <div>
            <p className="eyebrow">Extension Owlbear Rodeo</p>
            <h1>Tactical GM Suite</h1>
            <p>Version {APP_VERSION} · Commit {APP_COMMIT_SHORT ? (
              <a href={`https://github.com/thp21000/Tactical-GM-Suite/commit/${APP_COMMIT}`}
                target="_blank" rel="noopener noreferrer" title={APP_COMMIT}>
                {APP_COMMIT_SHORT}
              </a>
            ) : "non disponible"}</p>
          </div>
          <Badge tone="warning">Bloc actif : Stat Tracker</Badge>
        </div>
      </Panel>

      <div className="metrics">
        <Panel>
          <strong>{obr.isAvailable ? "Disponible" : "Non disponible"}</strong>
          <span>OBR</span>
        </Panel>
        <Panel>
          <strong>{obr.isReady ? "Prêt" : "Non prêt"}</strong>
          <span>État Owlbear</span>
        </Panel>
        <Panel>
          <strong>{countEnabledModules(moduleStates)}</strong>
          <span>Modules activés</span>
        </Panel>
      </div>

      {moduleStates[MODULE_IDS.STATS] ? <StatDashboardOverview obr={obr} /> : null}

      <Panel title="Modules principaux">
        <div className="compact-cards">
          {previewModules.map((module) => (
            <div key={module.id} className="compact-card">
              <Badge>{module.shortName}</Badge>
              <strong>{module.name}</strong>
              <p>{module.description}</p>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
