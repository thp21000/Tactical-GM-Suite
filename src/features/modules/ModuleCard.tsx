import type {GmSuiteModule} from "../../core/modules/moduleTypes";
import {Toggle} from "../../shared/components/Toggle";
import {useI18n} from "../../i18n";
import {Lock, Activity, ListOrdered, Ruler, LayoutDashboard, CalendarDays, Package,Crown,Beer,CloudSun,Eye} from "lucide-react";
import {MODULE_IDS} from "../../core/constants/ids";
import "../../shared/styles/coreWorkspace.css";
const icons:Record<string,typeof Activity>={[MODULE_IDS.CORE]:LayoutDashboard,[MODULE_IDS.INITIATIVE]:ListOrdered,[MODULE_IDS.RANGE]:Ruler,[MODULE_IDS.STATS]:Activity,[MODULE_IDS.CALENDAR]:CalendarDays,[MODULE_IDS.LOOT_TABLE]:Package,[MODULE_IDS.BOSS]:Crown,[MODULE_IDS.TAVERN]:Beer,[MODULE_IDS.ENVIRONMENT]:CloudSun,[MODULE_IDS.VISION]:Eye};
export function ModuleCard({module,enabled,onToggle}:{module:GmSuiteModule;enabled:boolean;onToggle?:(enabled:boolean)=>void}){
 const {t}=useI18n();
 const Icon=icons[module.id]??Package;
 const title=module.route?t("dashboard.nav."+module.route):t("dashboard.future."+module.id);
 return <article className="core-ws-module">
   <span className="core-ws-tool-icon" data-tool={module.route}><Icon size={19}/></span>
   <div className="core-ws-tool-copy"><strong>{title}</strong><small>{module.route&&module.canDisable?t("dashboard.tool."+module.route):module.route?t("settings.workspace.coreHelp"):t("dashboard.deferred")}</small></div>
   {module.route&&module.canDisable&&onToggle?<Toggle checked={enabled} label={title} onChange={onToggle}/>:module.route?<Lock size={15} aria-label={t("settings.workspace.locked")}/>:null}
 </article>;
}
