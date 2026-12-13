import {useI18n} from "../../../i18n";
import {CLASSIC_NAME_FONTS,THEME_NAME_FONTS,type TokenNameFont} from "../services/statTokenNameSettings";
import {StatTokenNamePreview} from "./StatTokenNamePreview";
import type {StatRoomSettings,StatRoomSettingsPatch,StatTokenDockPosition} from "../services/statRoomSettings";
export function StatTokenNameSettingsFields({settings,disabled,savePatch}:{settings:StatRoomSettings;disabled:boolean;savePatch:(patch:StatRoomSettingsPatch)=>Promise<unknown>}){
 const {t,ui}=useI18n();
 return (<section className="stat-name-settings" aria-label={t("ui.nom.sur.le.token")}>
        <div className="stat-room-settings__header"><strong>{t("ui.nom.sur.le.token")}</strong><span>{t("tokenTools.name.settingsHelp")}</span></div>
        <label className="stat-ws-field">{t("ui.police")}
          <select disabled={disabled} value={settings.tokenNameFont} onChange={event => void savePatch({tokenNameFont:event.target.value as TokenNameFont}).catch(() => undefined)}>
            <optgroup label={t("ui.classiques")}>{CLASSIC_NAME_FONTS.map(font => <option key={font} value={font}>{font}</option>)}</optgroup>
            {THEME_NAME_FONTS.map(({category,font}) => <optgroup key={category} label={ui(category)}><option value={font}>{font}</option></optgroup>)}
          </select>
        </label>
        <label className="stat-ws-field">{t("ui.taille.10.48")}
          <select disabled={disabled} value={settings.tokenNameSize} onChange={event => void savePatch({tokenNameSize:Number(event.target.value)}).catch(() => undefined)}>
            {Array.from({length:39},(_,i)=>i+10).map(size=><option key={size} value={size}>{size}</option>)}
          </select>
        </label>
        <label className="stat-ws-field">{t("ui.position")}
          <select disabled={disabled} value={settings.tokenNamePosition} onChange={event => void savePatch({tokenNamePosition:event.target.value as StatTokenDockPosition}).catch(() => undefined)}>
            <option value="top">{t("ui.au.dessus")}</option><option value="bottom">{t("ui.en.dessous")}</option>
          </select>
        </label>
        <label className="stat-room-settings__toggle-row">
          <span className="stat-room-settings__copy"><strong>{t("ui.fond.gris.semi.transparent")}</strong><span>{t("ui.ameliore.la.lisibilite.sur.la.carte")}</span></span>
          <input type="checkbox" checked={settings.tokenNameBackground} disabled={disabled}
            onChange={event=>void savePatch({tokenNameBackground:event.target.checked}).catch(()=>undefined)}/>
          <span className="stat-room-settings__switch" aria-hidden="true"><span/></span>
        </label>
        <StatTokenNamePreview settings={settings}/>
      </section>);
}
