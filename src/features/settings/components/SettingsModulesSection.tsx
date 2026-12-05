import { moduleRegistry } from "../../../core/modules/moduleRegistry";
import type { ModuleStateMap } from "../../../core/modules/moduleState";
import { useI18n } from "../../../i18n";
import { ModuleCard } from "../../modules/ModuleCard";
type Props={moduleStates:ModuleStateMap;onToggleModule:(id:string,enabled:boolean)=>void};
export function SettingsModulesSection({moduleStates,onToggleModule}:Props){
  const {t}=useI18n();
  return <div className="core-ws-section">
    <p className="core-ws-muted">{t("settings.workspace.modulesHelp")}</p>
    <div className="core-ws-tool-list">{moduleRegistry.filter(m=>m.route).map(module=><ModuleCard key={module.id} module={module} enabled={moduleStates[module.id]} onToggle={enabled=>onToggleModule(module.id,enabled)}/>)}</div>
    <h2>{t("dashboard.future")}</h2>
    <div className="core-ws-tool-list">{moduleRegistry.filter(m=>!m.route).map(module=><ModuleCard key={module.id} module={module} enabled={false}/>)}</div>
  </div>;
}
