import {SectionTabs} from "../../shared/components/SectionTabs";
import {SettingsPerformanceSection} from "./components/SettingsPerformanceSection";
import {BackupPanel} from "../../shared/components/BackupPanel";
import {useRememberedChoice} from "../../shared/hooks/useRememberedUi";
import {SlidersHorizontal, Layers, Wrench} from "lucide-react";
import type {ModuleStateMap} from "../../core/modules/moduleState";
import type {ObrReadyState} from "../../core/obr/obrReady";
import type {TgmTheme} from "../../core/theme/obrTheme";
import {useAppPreferences} from "../../core/preferences/AppPreferencesProvider";
import {useI18n} from "../../i18n";
import {SettingsTokenNameSection} from "./components/SettingsTokenNameSection";
import {SettingsGeneralSection} from "./components/SettingsGeneralSection";
import {SettingsAppearanceSection} from "./components/SettingsAppearanceSection";
import {SettingsModulesSection} from "./components/SettingsModulesSection";
import {SettingsDebugSection} from "./components/SettingsDebugSection";
import {SettingsStorageSection} from "./components/SettingsStorageSection";
import {SettingsAboutSection} from "./components/SettingsAboutSection";
import "./settingsPreferences.css";
import "../../shared/styles/coreWorkspace.css";
type Props={obr:ObrReadyState;moduleStates:ModuleStateMap;onToggleModule:(id:string,enabled:boolean)=>void;onReset:()=>void;theme:TgmTheme};
const views=[{id:"general",Icon:SlidersHorizontal},{id:"modules",Icon:Layers},{id:"maintenance",Icon:Wrench}] as const;
export function SettingsPage({obr,moduleStates,onToggleModule,onReset,theme}:Props){
  const {t}=useI18n();
  const {storageStatus}=useAppPreferences();
  const [view,setView]=useRememberedChoice<typeof views[number]["id"]>("settings/view","general",views.map(view=>view.id));
  return <div className="core-ws settings-page" data-ui-scroll-view={view}>
    <header className="core-ws-heading"><div><h1>{t("dashboard.nav.settings")}</h1><p>{t("settings.workspace.subtitle")}</p></div></header>
    <SectionTabs label={t("dashboard.nav.settings")} value={view} items={views.map(({id,Icon})=>({id,label:t("settings.workspace."+id),icon:<Icon size={15}/>}))} onChange={setView}/>
    {storageStatus==="error"?<p className="core-ws-error" role="alert">{t("settings.workspace.storageError")}</p>:null}
    {view==="general"?<>
      <section className="core-ws-surface core-ws-section"><h2>{t("settings.general.sectionTitle")}</h2><SettingsGeneralSection/></section>
      <SettingsTokenNameSection/>
      <BackupPanel scope="all"/>
      <section className="core-ws-surface core-ws-section"><h2>{t("settings.workspace.appearance")}</h2><SettingsAppearanceSection theme={theme}/></section>
    </>:null}
    {view==="modules"?<section className="core-ws-section"><h2>{t("settings.workspace.modules")}</h2><SettingsModulesSection moduleStates={moduleStates} onToggleModule={onToggleModule}/></section>:null}
    {view==="maintenance"?<>
      <SettingsPerformanceSection/>
      <section className="core-ws-surface core-ws-section"><h2>{t("settings.workspace.about")}</h2><SettingsAboutSection obr={obr}/></section>
      <section className="core-ws-surface core-ws-section"><h2>{t("settings.workspace.diagnostics")}</h2><SettingsDebugSection obr={obr} moduleStates={moduleStates} theme={theme}/></section>
      <section className="core-ws-surface core-ws-section"><h2>{t("settings.workspace.storage")}</h2><SettingsStorageSection onReset={onReset}/></section>
    </>:null}
  </div>;
}
