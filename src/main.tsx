import {MODULE_IDS} from "./core/constants/ids";
import {useAppPreferences} from "./core/preferences/AppPreferencesProvider";
import {useI18n} from "./i18n";
import React,{lazy,Suspense} from "react";
const BossPresentation=lazy(()=>import("./features/boss/BossPresentation"));
const TavernPresentation=lazy(()=>import("./features/tavern/TavernPresentation"));
const TavernDialogue=lazy(()=>import("./features/tavern/TavernDialogue"));
const LootPage=lazy(()=>import("./features/loot/LootPage"));
const CalendarPage=lazy(()=>import("./features/calendar/CalendarPage"));
import ReactDOM from "react-dom/client";
const App=lazy(()=>import("./App"));
const ReachLibraryApp=lazy(()=>import("./features/range/components/ReachLibraryApp").then(m=>({default:m.ReachLibraryApp})));
import { AppPreferencesProvider } from "./core/preferences/AppPreferencesProvider";
const StatConditionContextAccessGate=lazy(()=>import("./features/stats/context/StatConditionContextAccessGate").then(m=>({default:m.StatConditionContextAccessGate})));
const StatTrackerContextMenuApp=lazy(()=>import("./features/stats/context/StatTrackerContextMenuApp").then(m=>({default:m.StatTrackerContextMenuApp})));
const LightPlacementApp=lazy(()=>import("./features/environment/LightPlacementApp"));
const TokenToolsPopoverApp=lazy(()=>import("./features/token-tools/TokenToolsPopoverApp").then(m=>({default:m.TokenToolsPopoverApp})));
import { I18nProvider } from "./i18n";
import {ThemeProvider} from "./shared/components/ThemeProvider";
import "./shared/styles/globals.css";
import "./shared/styles/scrollbars.css";
import "./features/stats/statTrackerUi.css";
import "./features/stats/context/statConditionCustomSelect.css";
import "./features/stats/context/statConditionListMeta.css";
import "./shared/styles/obrIntegratedUi.css";
import "./shared/styles/disclosure.css";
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
function ViewLoading(){const {t}=useI18n();return <p role="status" style={{padding:12}}>{t("modules.loading")}</p>;}
const view = new URLSearchParams(window.location.search).get("view");
// Only the action has a permanently constrained, internally scrolling shell.
const transparent=view==="boss-presentation"||view==="tavern-presentation";
const standalone=transparent||view==="tavern-dialogue"||view==="loot-gain"||view?.startsWith("calendar-")||view==="reach-library"||view==="stats-conditions"||view==="stats-trackers"||view==="token-tools"||view==="light-placement";
if(view!=="background"&&!standalone)document.body.classList.add("tgm-action-host");
if(view==="tavern-dialogue"){
  // Interactive overlay: keep Owlbear visible, but unlike cinematics allow clicks.
  document.documentElement.classList.add("tavern-dialogue-host");
  document.documentElement.style.setProperty("color-scheme","normal","important");
  for(const node of [document.documentElement,document.body,document.getElementById("root")])node?.style.setProperty("background","transparent","important");
}
if(transparent){
  // Apply before the lazy presentation loads; avoid a themed iframe flash.
  document.documentElement.classList.add("boss-presentation-host");
  // Match the standalone Initiative iframe: forcing dark can make the browser paint an opaque canvas.
  document.documentElement.style.setProperty("color-scheme","normal","important");
  for(const node of [document.documentElement,document.body,document.getElementById("root")]){
    node?.style.setProperty("background","transparent","important");
    node?.style.setProperty("pointer-events","none","important");
  }
}

if (view === "background") {
  // Legacy background URL: do not load these services in every action/modal.
  void Promise.all([import("./features/stats/background/setupStatBackground"),import("./features/token-tools/setupTokenToolsBackground")]).then(([stats,tokens])=>{stats.setupStatBackground();tokens.setupTokenToolsBackground();}).catch(error=>console.warn("[TGM legacy background]",error));
} else {
  const page =
    view === "boss-presentation" ? (
      <BossPresentation/>
    ) : view === "tavern-presentation" ? (
      <TavernPresentation/>
    ) : view === "tavern-dialogue" ? (
      <LocalModuleView id={MODULE_IDS.TAVERN}><TavernDialogue/></LocalModuleView>
    ) : view === "loot-gain" ? (
      <Suspense fallback={null}><LootPage gain/></Suspense>
    ) : view?.startsWith("calendar-") ? (
      <Suspense fallback={null}><CalendarPage modalView={view.slice("calendar-".length)}/></Suspense>
    ) : view === "reach-library" ? (
      <LocalModuleView id={MODULE_IDS.RANGE}><ReachLibraryApp /></LocalModuleView>
    ) : view === "stats-conditions" ? (
      <LocalModuleView id={MODULE_IDS.STATS}><StatConditionContextAccessGate /></LocalModuleView>
    ) : view === "stats-trackers" ? (
      <LocalModuleView id={MODULE_IDS.STATS}><StatTrackerContextMenuApp /></LocalModuleView>
    ) : view === "light-placement" ? (
      <LocalModuleView id={MODULE_IDS.VISION}><LightPlacementApp/></LocalModuleView>
    ) : view === "token-tools" ? (
      <TokenToolsPopoverApp />
    ) : (
      <App />
    );

  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <AppPreferencesProvider>
        <I18nProvider>{transparent?<Suspense fallback={null}>{page}</Suspense>:<ThemeProvider><Suspense fallback={<ViewLoading/>}>{page}</Suspense></ThemeProvider>}</I18nProvider>
      </AppPreferencesProvider>
    </React.StrictMode>,
  );
}
