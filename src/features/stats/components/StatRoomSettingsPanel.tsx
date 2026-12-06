import { SOUND_TOKEN_TYPES, DEFAULT_TOKEN_SOUND_POLICY } from "../services/statTokenSoundSettings";
import { STAT_TOKEN_TYPE_LABELS } from "../services/statLabels";
import { useI18n } from "../../../i18n";
import { useStatRoomSettings } from "../hooks/useStatRoomSettings";
import { CLASSIC_NAME_FONTS, THEME_NAME_FONTS, type TokenNameFont } from "../services/statTokenNameSettings";
import { StatTokenNamePreview } from "./StatTokenNamePreview";
import type { StatTokenDockPosition } from "../services/statRoomSettings";

type Props = {
  enabled: boolean;
};

export function StatRoomSettingsPanel({ enabled }: Props) {
  const { t,ui } = useI18n();
  const roomSettings = useStatRoomSettings(enabled);
  const checked = roomSettings.settings.allowPlayerConditions;
  const disabled = !enabled || roomSettings.loading || roomSettings.saving;

  return (
    <div className="stat-room-settings">
      <div className="stat-room-settings__header">
        <strong>{t("stats.settings.permissions.title")}</strong>
        <span>{t("stats.settings.permissions.summary")}</span>
      </div>

      <label className="stat-room-settings__toggle-row">
        <span className="stat-room-settings__copy">
          <strong>{t("stats.settings.playerConditions.label")}</strong>
          <span>{t("stats.settings.playerConditions.help")}</span>
        </span>

        <input
          checked={checked}
          disabled={disabled}
          type="checkbox"
          onChange={(event) => {
            void roomSettings
              .setAllowPlayerConditions(event.target.checked)
              .catch(() => undefined);
          }}
        />
        <span className="stat-room-settings__switch" aria-hidden="true">
          <span />
        </span>
      </label>

      <label className="stat-room-settings__toggle-row">
        <span className="stat-room-settings__copy">
          <strong>{t("stats.settings.tokenDock.label")}</strong>
          <span>{t("stats.settings.tokenDock.help")}</span>
        </span>
        <select
          aria-label={t("stats.settings.tokenDock.label")}
          disabled={disabled}
          value={roomSettings.settings.tokenStatsPosition}
          onChange={(event) => {
            const position = event.target.value as StatTokenDockPosition;
            void roomSettings.setTokenStatsPosition(position).catch(() => undefined);
          }}
        >
          <option value="top">{t("stats.settings.tokenDock.top")}</option>
          <option value="bottom">{t("stats.settings.tokenDock.bottom")}</option>
        </select>
      </label>

      <section className="stat-name-settings" aria-label={t("ui.nom.sur.le.token")}>
        <div className="stat-room-settings__header"><strong>{t("ui.nom.sur.le.token")}</strong><span>{t("ui.reglages.communs.aux.noms.actives.avec.le.bouton.t.de.chaque.fiche")}</span></div>
        <label className="stat-ws-field">{t("ui.police")}
          <select disabled={disabled} value={roomSettings.settings.tokenNameFont} onChange={event => void roomSettings.savePatch({tokenNameFont:event.target.value as TokenNameFont}).catch(() => undefined)}>
            <optgroup label={t("ui.classiques")}>{CLASSIC_NAME_FONTS.map(font => <option key={font} value={font}>{font}</option>)}</optgroup>
            {THEME_NAME_FONTS.map(({category,font}) => <optgroup key={category} label={ui(category)}><option value={font}>{font}</option></optgroup>)}
          </select>
        </label>
        <label className="stat-ws-field">{t("ui.taille.10.48")}
          <select disabled={disabled} value={roomSettings.settings.tokenNameSize} onChange={event => void roomSettings.savePatch({tokenNameSize:Number(event.target.value)}).catch(() => undefined)}>
            {Array.from({length:39},(_,i)=>i+10).map(size=><option key={size} value={size}>{size}</option>)}
          </select>
        </label>
        <label className="stat-ws-field">{t("ui.position")}
          <select disabled={disabled} value={roomSettings.settings.tokenNamePosition} onChange={event => void roomSettings.savePatch({tokenNamePosition:event.target.value as StatTokenDockPosition}).catch(() => undefined)}>
            <option value="top">{t("ui.au.dessus")}</option><option value="bottom">{t("ui.en.dessous")}</option>
          </select>
        </label>
        <label className="stat-room-settings__toggle-row">
          <span className="stat-room-settings__copy"><strong>{t("ui.fond.gris.semi.transparent")}</strong><span>{t("ui.ameliore.la.lisibilite.sur.la.carte")}</span></span>
          <input type="checkbox" checked={roomSettings.settings.tokenNameBackground} disabled={disabled}
            onChange={event=>void roomSettings.savePatch({tokenNameBackground:event.target.checked}).catch(()=>undefined)}/>
          <span className="stat-room-settings__switch" aria-hidden="true"><span/></span>
        </label>
        <StatTokenNamePreview settings={roomSettings.settings}/>
      </section>
      <section className="stat-name-settings stat-sound-settings" aria-label={t("ui.sons.par.type.de.token")}>
        <div className="stat-room-settings__header">
          <strong>{t("ui.sons.par.type.de.token")}</strong>
          <span>{t("ui.diffusion.dans.toute.la.salle.cast.inclus.un.tracker.doit.egalement.avoir.son.option.sonore.activee")}</span>
        </div>
        <div className="stat-sound-settings__grid">
          {SOUND_TOKEN_TYPES.map(type=>(
            <label key={type} className="stat-room-settings__toggle-row">
              <span className="stat-room-settings__copy"><strong>{ui(STAT_TOKEN_TYPE_LABELS[type])}</strong></span>
              <input type="checkbox" checked={roomSettings.settings.soundByTokenType[type]} disabled={disabled}
                onChange={event=>void roomSettings.savePatch({soundByTokenType:{[type]:event.target.checked}}).catch(()=>undefined)}/>
              <span className="stat-room-settings__switch" aria-hidden="true"><span/></span>
            </label>
          ))}
        </div>
        <button type="button" disabled={disabled} onClick={()=>void roomSettings.savePatch({soundByTokenType:{...DEFAULT_TOKEN_SOUND_POLICY}}).catch(()=>undefined)}>{t("ui.retablir.les.reglages.sonores.par.defaut")}</button>
      </section>
      {roomSettings.error ? (
        <p className="stat-room-settings__error">{t("stats.settings.error")}</p>
      ) : null}
    </div>
  );
}
