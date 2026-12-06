import LootApp from "./vendor/App";
import SharedGainPage from "./vendor/components/SharedGainPage";
import {useAppPreferences} from "../../core/preferences/AppPreferencesProvider";
import {useI18n} from "../../i18n";
import {useObrReady} from "../../shared/hooks/useObrReady";
import "../../shared/styles/coreWorkspace.css";
import "../../shared/components/sectionTabs.css";
import "./lootWorkspace.css";
export default function LootPage({gain=false}:{gain?:boolean}){
 const {gameSystem}=useAppPreferences();
 const {t}=useI18n();
 const obr=useObrReady();
 if(gain)return <div className="loot-workspace"><SharedGainPage/></div>;
 if(gameSystem==="GENERIC")return <div className="loot-workspace"><p role="status">{t("lootAddon.integration.generic")}</p></div>;
 if(!obr.isAvailable||!obr.isReady)return <div className="loot-workspace"><p role="status">{t("lootAddon.integration.connect")}</p></div>;
 return <div className="loot-workspace"><LootApp key={gameSystem} currentSystem={gameSystem}/></div>;
}
