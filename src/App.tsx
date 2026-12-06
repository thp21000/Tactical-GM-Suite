import {lazy,Suspense,useEffect} from "react";
import {useRememberedChoice} from "./shared/hooks/useRememberedUi";
import { useAppPreferences } from "./core/preferences/AppPreferencesProvider";
import { resolveAppRoute } from "./core/modules/moduleState";
import type { AppRoute } from "./core/types/coreTypes";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { DebugPage } from "./features/debug/DebugPage";
import { InitiativePage } from "./features/initiative/InitiativePage";
import { ModulesPage } from "./features/modules/ModulesPage";
import { RangePage } from "./features/range/RangePage";
import { SettingsPage } from "./features/settings/SettingsPage";
import { StatTrackerPage } from "./features/stats/StatTrackerPage";
import { AppShell } from "./shared/components/AppShell";
import {resizeActionPopover} from "./core/obr/obrAction";
import { useObrReady } from "./shared/hooks/useObrReady";
import { useObrTheme } from "./shared/hooks/useObrTheme";
import {useI18n} from "./i18n";
const LootPage=lazy(()=>import("./features/loot/LootPage"));
const CalendarPage=lazy(()=>import("./features/calendar/CalendarPage"));

export default function App() {
  const [route,setRoute]=useRememberedChoice<AppRoute>("route","dashboard",["dashboard","initiative","range","stats","calendar","loot","modules","settings","debug"]);
  const {t}=useI18n();
  const obr = useObrReady();
  const theme = useObrTheme(obr);
  const { moduleStates, setModuleEnabled, resetLocalPreferences } =
    useAppPreferences();

  const activeRoute = resolveAppRoute(route,moduleStates);
  useEffect(()=>{if(route!==activeRoute)setRoute(activeRoute);},[route,activeRoute]);
  useEffect(()=>{
    if(obr.isAvailable&&obr.isReady)void resizeActionPopover(activeRoute).catch(error=>console.error("Action popover resize failed",error));
  },[activeRoute,obr.isAvailable,obr.isReady]);
  const navigate=(next:AppRoute)=>setRoute(resolveAppRoute(next,moduleStates));
  const page = (() => {
    switch (activeRoute) {
      case "initiative":
        return <InitiativePage obr={obr} />;
      case "range":
        return <RangePage obr={obr} />;
      case "stats":
        return <StatTrackerPage obr={obr} />;
      case "calendar":
        return <Suspense fallback={<p role="status">{t("calendarAddon.integration.loading")}</p>}><CalendarPage/></Suspense>;
      case "loot":
        return <Suspense fallback={<p role="status">{t("lootAddon.integration.loading")}</p>}><LootPage/></Suspense>;
      case "modules":
        return (
          <ModulesPage
            moduleStates={moduleStates}
            onToggleModule={setModuleEnabled}
          />
        );
      case "settings":
        return (
          <SettingsPage
            obr={obr}
            moduleStates={moduleStates}
            onToggleModule={setModuleEnabled}
            onReset={resetLocalPreferences}
            theme={theme}
          />
        );
      case "debug":
        return <DebugPage obr={obr} moduleStates={moduleStates} theme={theme} />;
      case "dashboard":
      default:
        return <DashboardPage obr={obr} moduleStates={moduleStates} onNavigate={navigate} />;
    }
  })();

  return (
    <AppShell route={activeRoute} onRouteChange={navigate}>
      {page}
    </AppShell>
  );
}
