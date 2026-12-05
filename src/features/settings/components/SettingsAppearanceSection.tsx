import type {TgmTheme} from "../../../core/theme/obrTheme";
import {useI18n} from "../../../i18n";
export function SettingsAppearanceSection({theme}:{theme:TgmTheme}){
  const {t}=useI18n();
  return <div className="core-ws-appearance">
    <div className="core-ws-line"><strong>{t("settings.workspace.themeSource")}</strong><span>{theme.source==="owlbear"?"Owlbear":"Neutral Glass"}</span></div>
    <div className="core-ws-line"><strong>{t("settings.workspace.themeMode")}</strong><span>{t("settings.workspace.mode."+ (theme.mode??"unknown"))}</span></div>
    <div className="core-ws-swatches" aria-label={t("settings.workspace.colors")}>
      {["bg","surface","accent","text"].map(key=><div key={key}><span style={{background:theme.variables["--tgm-obr-"+key]}}/><small>{t("settings.workspace.color."+key)}</small></div>)}
    </div>
    <p>{t("settings.workspace.themeHelp")}</p>
  </div>;
}
