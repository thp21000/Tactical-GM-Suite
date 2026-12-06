import {APP_VERSION,APP_COMMIT,APP_COMMIT_SHORT} from "../../../core/constants/version";
import type {ObrReadyState} from "../../../core/obr/obrReady";
import {useI18n} from "../../../i18n";
import {ArrowUpRight} from "lucide-react";
const repo="https://github.com/thp21000/Tactical-GM-Suite";
export function SettingsAboutSection({obr:_obr}:{obr:ObrReadyState}){
 const {t}=useI18n();
 return <div className="core-ws-section">
   <div className="core-ws-line"><strong>Tactical GM Suite</strong><span>v{APP_VERSION}{APP_COMMIT_SHORT?" · "+APP_COMMIT_SHORT:""}</span></div>
   <div className="core-ws-links">
     {APP_COMMIT?<a href={repo+"/commit/"+APP_COMMIT} target="_blank" rel="noopener noreferrer">{t("settings.workspace.commit")} <ArrowUpRight size={12}/></a>:null}
     <a href={repo} target="_blank" rel="noopener noreferrer">GitHub <ArrowUpRight size={12}/></a>
     <a href={repo+"/issues"} target="_blank" rel="noopener noreferrer">{t("settings.workspace.issues")} <ArrowUpRight size={12}/></a>
     <a href="https://thp21000.github.io/Tactical-GM-Suite/manifest.json" target="_blank" rel="noopener noreferrer">{t("settings.about.manifest")} <ArrowUpRight size={12}/></a>
   </div>
 </div>;
}
