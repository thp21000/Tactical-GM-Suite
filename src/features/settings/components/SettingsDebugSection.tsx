import {useState} from "react";
import {useRememberedFlag} from "../../../shared/hooks/useRememberedUi";
import {Copy, Check} from "lucide-react";
import {APP_VERSION,APP_COMMIT} from "../../../core/constants/version";
import {EXTENSION_ID} from "../../../core/constants/ids";
import {moduleRegistry} from "../../../core/modules/moduleRegistry";
import type {ModuleStateMap} from "../../../core/modules/moduleState";
import type {ObrReadyState} from "../../../core/obr/obrReady";
import type {TgmTheme} from "../../../core/theme/obrTheme";
import {useI18n} from "../../../i18n";
import {useAppPreferences} from "../../../core/preferences/AppPreferencesProvider";
import "../../../shared/styles/coreWorkspace.css";
export type SettingsDebugSectionProps={obr:ObrReadyState;moduleStates:ModuleStateMap;theme:TgmTheme};
export function SettingsDebugSection({obr,moduleStates,theme}:SettingsDebugSectionProps){
  const {t}=useI18n();const {language,gameSystem,storageStatus}=useAppPreferences();
  const [copy,setCopy]=useState<"idle"|"success"|"error">("idle");
  const [expanded,setExpanded]=useRememberedFlag("settings/diagnostic/report",false);
  // No player IDs, names, room keys, token values or stale local scene counts.
  const report=JSON.stringify({extension:EXTENSION_ID,version:APP_VERSION,commit:APP_COMMIT||null,
    owlBear:{available:obr.isAvailable,ready:obr.isReady},theme:{source:theme.source,mode:theme.mode,accent:theme.accent},
    preferences:{language,gameSystem,storage:storageStatus,modules:Object.fromEntries(moduleRegistry.map(m=>[m.id,!!moduleStates[m.id]]))}},null,2);
  async function copyReport(){
    try{await navigator.clipboard.writeText(report);setCopy("success");}
    catch{setCopy("error");setExpanded(true);}
  }
  return <div className="core-ws core-ws-section">
    <p className="core-ws-muted">{t("settings.workspace.diagnosticsHelp")}</p>
    <button type="button" onClick={()=>void copyReport()}>{copy==="success"?<Check size={15}/>:<Copy size={15}/>} {t("settings.workspace.copy")}</button>
    {copy!=="idle"?<p role="status">{t(copy==="success"?"settings.workspace.copied":"settings.workspace.copyError")}</p>:null}
    <details className="core-ws-report" open={expanded} onToggle={event=>setExpanded(event.currentTarget.open)}><summary>{t("settings.workspace.report")}</summary><textarea readOnly value={report} aria-label={t("settings.workspace.report")} rows={10} onFocus={e=>e.target.select()}/></details>
  </div>;
}
