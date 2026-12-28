import {lazy,Suspense,useEffect} from "react";
const BossPage=lazy(()=>import("./features/boss/BossPage"));
const VisionPage=lazy(()=>import("./features/vision/VisionPage"));
const EnvironmentPage=lazy(()=>import("./features/environment/EnvironmentPage"));
const TavernPage=lazy(()=>import("./features/tavern/TavernPage"));
import {useRememberedChoice} from "./shared/hooks/useRememberedUi";
import { useAppPreferences } from "./core/preferences/AppPreferencesProvider";
import { resolveAppRoute } from "./core/modules/moduleState";
import type { AppRoute } from "./core/types/coreTypes";
import { DashboardPage } from "./features/dashboard/DashboardPage";
const DebugPage=lazy(()=>import("./features/debug/DebugPage").then(m=>({default:m.DebugPage})));
const InitiativePage=lazy(()=>import("./features/initiative/InitiativePage").then(m=>({default:m.InitiativePage})));
const ModulesPage=lazy(()=>import("./features/modules/ModulesPage").then(m=>({default:m.ModulesPage})));
const RangePage=lazy(()=>import("./features/range/RangePage").then(m=>({default:m.RangePage})));
const SettingsPage=lazy(()=>import("./features/settings/SettingsPage").then(m=>({default:m.SettingsPage})));
const StatTrackerPage=lazy(()=>import("./features/stats/StatTrackerPage").then(m=>({default:m.StatTrackerPage})));
import { AppShell } from "./shared/components/AppShell";
import { useObrReady } from "./shared/hooks/useObrReady";
import {useTgmTheme} from "./shared/components/ThemeProvider";
import {useI18n} from "./i18n";
const LootPage=lazy(()=>import("./features/loot/LootPage"));
const CalendarPage=lazy(()=>import("./features/calendar/CalendarPage"));

export default function App() {
  const [route,setRoute]=useRememberedChoice<AppRoute>("route","dashboard",["dashboard","initiative","range","stats","calendar","loot","boss","tavern","environment","vision","modules","settings","debug"]);
  const {t}=useI18n();
  const obr = useObrReady();
  const theme = useTgmTheme();
  const { moduleStates, setModuleEnabled, resetLocalPreferences } =
    useAppPreferences();

  const activeRoute = resolveAppRoute(route,moduleStates);
  useEffect(()=>{if(route!==activeRoute)setRoute(activeRoute);},[route,activeRoute]);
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
      case "boss":
        return <BossPage obr={obr}/>;
      case "vision":
        return <VisionPage obr={obr}/>;
      case "environment":
        return <EnvironmentPage obr={obr}/>;
      case "tavern":
        return <TavernPage obr={obr}/>;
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
    <AppShell route={activeRoute} onRouteChange={navigate} obr={obr}>
      <Suspense fallback={<p role="status">{t("modules.loading")}</p>}>{page}</Suspense>
    </AppShell>
  );
}
