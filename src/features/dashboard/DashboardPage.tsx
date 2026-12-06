import { Activity, ArrowUpRight, ChevronRight, ListOrdered, Ruler, Settings, Circle, CalendarDays, Package } from "lucide-react";
import { APP_VERSION, APP_COMMIT, APP_COMMIT_SHORT } from "../../core/constants/version";
import { moduleRegistry } from "../../core/modules/moduleRegistry";
import { canOpenAppRoute, type ModuleStateMap } from "../../core/modules/moduleState";
import type { ObrReadyState } from "../../core/obr/obrReady";
import type { AppRoute } from "../../core/types/coreTypes";
import { useAppPreferences } from "../../core/preferences/AppPreferencesProvider";
import { useI18n } from "../../i18n";
import {useDashboardSession} from "./useDashboardSession";
import "../../shared/styles/coreWorkspace.css";
const icons={initiative:ListOrdered,range:Ruler,stats:Activity} as const;
type ToolRoute=keyof typeof icons;
type Props={obr:ObrReadyState;moduleStates:ModuleStateMap;onNavigate:(route:AppRoute)=>void};
export function DashboardPage({obr,moduleStates,onNavigate}:Props){
  const {t}=useI18n();
  const {gameSystem}=useAppPreferences();
  const session=useDashboardSession(obr);
  const tools=moduleRegistry.filter(m=>m.route&&m.canDisable&&canOpenAppRoute(m.route,moduleStates));
  const status=!obr.isAvailable?"local":!obr.isReady?"connecting":session.sceneReady===true?"ready":session.sceneReady===false?"scenePending":"connecting";
  return <div className="core-ws">
    <header className="core-ws-heading">
      <div><h1>Tactical GM Suite</h1><p>{t("dashboard.subtitle")}</p></div>
      <button type="button" className="core-ws-icon-button" title={t("dashboard.nav.settings")} aria-label={t("dashboard.nav.settings")} onClick={()=>onNavigate("settings")}><Settings size={19}/></button>
    </header>
    <div className="core-ws-surface core-ws-session">
      <div className="core-ws-session-top"><span className="core-ws-status" data-state={status}><Circle size={10} fill="currentColor"/>{t("dashboard.status."+status)}</span>
        {session.role?<span className="core-ws-meta">{t("dashboard.role."+session.role)}</span>:null}</div>
      <div className="core-ws-session-bottom"><strong>{t("settings.general.system."+({PF2E:"pf2e",DND5E:"dnd5e",GENERIC:"generic"} as const)[gameSystem])}</strong>
        <span className="core-ws-meta">v{APP_VERSION}{APP_COMMIT_SHORT?<> · <a href={"https://github.com/thp21000/Tactical-GM-Suite/commit/"+APP_COMMIT} target="_blank" rel="noopener noreferrer" title={APP_COMMIT}>{APP_COMMIT_SHORT}</a></>:null}</span></div>
      {session.error?<p role="status">{t("dashboard.sessionError")}</p>:null}
    </div>
    <section className="core-ws-section">
      <h2>{t("dashboard.tools")}</h2>
      <div className="core-ws-tool-list">
        {tools.map(m=>{const route=m.route as ToolRoute;const Icon=icons[route];if(!Icon)return null;return <button type="button" key={m.id} className="core-ws-tool" onClick={()=>onNavigate(route)}>
          <span className="core-ws-tool-icon" data-tool={route}><Icon size={22}/></span><span className="core-ws-tool-copy"><strong>{t("dashboard.nav."+route)}</strong><small>{t("dashboard.tool."+route)}</small></span><ChevronRight size={17} className="core-ws-arrow"/>
        </button>;})}
        {!tools.length?<div className="core-ws-surface"><p>{t("dashboard.noTools")}</p><button type="button" onClick={()=>onNavigate("settings")}>{t("dashboard.nav.settings")}</button></div>:null}
      </div>
    </section>
    <section className="core-ws-section">
      <h2>{t("dashboard.future")}</h2>
      <div className="core-ws-surface core-ws-future">
        <div><CalendarDays size={17}/><span>{t("dashboard.future.calendar")}</span><small>{t("dashboard.deferred")}</small></div>
        <div><Package size={17}/><span>{t("dashboard.future.loot-table")}</span><small>{t("dashboard.deferred")}</small></div>
      </div>
    </section>
    <footer className="core-ws-footer"><a href="https://github.com/thp21000/Tactical-GM-Suite" target="_blank" rel="noopener noreferrer">GitHub <ArrowUpRight size={12}/></a></footer>
  </div>;
}
