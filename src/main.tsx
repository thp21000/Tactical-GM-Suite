import {MODULE_IDS} from "./core/constants/ids";
import {useAppPreferences} from "./core/preferences/AppPreferencesProvider";
import {useI18n} from "./i18n";
import React,{lazy,Suspense} from "react";
const LootPage=lazy(()=>import("./features/loot/LootPage"));
const CalendarPage=lazy(()=>import("./features/calendar/CalendarPage"));
import ReactDOM from "react-dom/client";
import App from "./App";
import {ReachLibraryApp} from "./features/range/components/ReachLibraryApp";
import { AppPreferencesProvider } from "./core/preferences/AppPreferencesProvider";
import { setupStatBackground } from "./features/stats/background/setupStatBackground";
import { StatConditionContextAccessGate } from "./features/stats/context/StatConditionContextAccessGate";
import { StatTrackerContextMenuApp } from "./features/stats/context/StatTrackerContextMenuApp";
import { setupTokenToolsBackground } from "./features/token-tools/setupTokenToolsBackground";
import { TokenToolsPopoverApp } from "./features/token-tools/TokenToolsPopoverApp";
import { I18nProvider } from "./i18n";
import "./shared/styles/globals.css";
import "./shared/styles/scrollbars.css";
import "./features/stats/statTrackerUi.css";
import "./features/stats/context/statConditionCustomSelect.css";
import "./features/stats/context/statConditionListMeta.css";
import "./shared/styles/obrIntegratedUi.css";
import "./features/stats/statMaxValueBar.css";
import "./features/stats/statMaxValueBarLiquid.css";
import "./features/stats/statCounterBar.css";
import "./features/stats/statFixedOrb.css";
import "./features/stats/statIconUnits.css";

function LocalModuleView({id,children}:{id:string;children:React.ReactNode}){
 const {moduleStates}=useAppPreferences();
 const {t}=useI18n();
 return moduleStates[id]?children:<main style={{padding:16}}><p role="status">{t("modules.localDisabled")}</p></main>;
}
const view = new URLSearchParams(window.location.search).get("view");

if (view === "background") {
  setupStatBackground();
  setupTokenToolsBackground();
} else {
  const page =
    view === "loot-gain" ? (
      <Suspense fallback={null}><LootPage gain/></Suspense>
    ) : view?.startsWith("calendar-") ? (
      <Suspense fallback={null}><CalendarPage modalView={view.slice("calendar-".length)}/></Suspense>
    ) : view === "reach-library" ? (
      <LocalModuleView id={MODULE_IDS.RANGE}><ReachLibraryApp /></LocalModuleView>
    ) : view === "stats-conditions" ? (
      <LocalModuleView id={MODULE_IDS.STATS}><StatConditionContextAccessGate /></LocalModuleView>
    ) : view === "stats-trackers" ? (
      <LocalModuleView id={MODULE_IDS.STATS}><StatTrackerContextMenuApp /></LocalModuleView>
    ) : view === "token-tools" ? (
      <TokenToolsPopoverApp />
    ) : (
      <App />
    );

  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <AppPreferencesProvider>
        <I18nProvider>{page}</I18nProvider>
      </AppPreferencesProvider>
    </React.StrictMode>,
  );
}
