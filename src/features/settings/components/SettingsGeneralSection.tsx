import {SUPPORTED_LANGUAGES} from "../../../core/config/appOptions";
import type {
  GameSystemPreference,
  LanguagePreference,
} from "../../../core/config/appOptions";
import { useAppPreferences } from "../../../core/preferences/AppPreferencesProvider";
import { useI18n } from "../../../i18n";
import flagFr from "../assets/flag-fr.svg";
import flagGb from "../assets/flag-gb.svg";

const flags:Partial<Record<LanguagePreference,string>>={fr:flagFr,en:flagGb};
const LANGUAGE_OPTIONS=SUPPORTED_LANGUAGES.map(id=>({id,shortLabel:id.toUpperCase(),flag:flags[id]}));

const SYSTEM_OPTIONS: Array<{
  id: GameSystemPreference;
  labelKey: string;
}> = [
  { id: "DND5E", labelKey: "settings.general.system.dnd5e" },
  { id: "PF2E", labelKey: "settings.general.system.pf2e" },
  { id: "GENERIC", labelKey: "settings.general.system.generic" },
];

export function SettingsGeneralSection() {
  const { language, gameSystem, setGameSystem, setLanguage,canSetGameSystem,systemError } = useAppPreferences();
  const { t } = useI18n();

  return (
    <div className="settings-general">
      <section className="settings-preference-group">
        <div>
          <strong>{t("settings.general.language.label")}</strong>
          <p className="muted">{t("settings.general.language.help")}</p>
        </div>

        <div className="settings-choice-grid settings-choice-grid--language">
          {LANGUAGE_OPTIONS.map((option) => {
            const active = language === option.id;
            return (
              <button
                aria-pressed={active}
                className={`settings-choice${active ? " settings-choice--active" : ""}`}
                key={option.id}
                type="button"
                onClick={() => setLanguage(option.id)}
              >
                {option.flag?<img alt="" aria-hidden="true" className="settings-choice__flag" src={option.flag}/>:null}
                <span className="settings-choice__code">{option.shortLabel}</span>
                <span>{new Intl.DisplayNames([option.id],{type:"language"}).of(option.id)??option.id}</span>
                {active ? (
                  <span
                    aria-label={t("settings.general.selected")}
                    className="settings-choice__selected"
                    title={t("settings.general.selected")}
                  >
                    ✓
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </section>

      <section className="settings-preference-group">
        <div>
          <strong>{t("settings.general.system.label")}</strong>
          <p className="muted">{t("settings.general.system.help")}</p>
        </div>

        <div className="settings-choice-grid settings-choice-grid--system">
          {SYSTEM_OPTIONS.map((option) => {
            const active = gameSystem === option.id;
            return (
              <button
                aria-pressed={active}
                className={`settings-choice settings-choice--system${active ? " settings-choice--active" : ""}`}
                key={option.id}
                type="button"
                disabled={!canSetGameSystem} onClick={() => setGameSystem(option.id)}
              >
                <span>{t(option.labelKey)}</span>
                <span
                  aria-hidden={!active}
                  className={`settings-choice__system-indicator${active ? " is-active" : ""}`}
                >
                  {active ? "✓" : ""}
                </span>
              </button>
            );
          })}
        </div>

        {!canSetGameSystem?<p>{t("settings.general.system.gmOnly")}</p>:null}
        {systemError?<p role="alert">{systemError}</p>:null}
        {gameSystem === "GENERIC" ? (
          <p className="settings-preference-note">
            {t("settings.general.system.genericHint")}
          </p>
        ) : null}
      </section>
    </div>
  );
}
