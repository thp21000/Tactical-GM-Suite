import {useAppPreferences} from "../../../core/preferences/AppPreferencesProvider";
import {useI18n} from "../../../i18n";
import {useStatRoomSettings} from "../../stats/hooks/useStatRoomSettings";
import {StatTokenNameSettingsFields} from "../../stats/components/StatTokenNameSettingsFields";
import "../../stats/statPanelWorkspace.css";
import "../../stats/statTrackerUi.css";
export function SettingsTokenNameSection(){
 const {canSetGameSystem}=useAppPreferences();
 const {t}=useI18n();
 const room=useStatRoomSettings(canSetGameSystem);
 if(!canSetGameSystem)return null;
 return <section className="core-ws-surface core-ws-section"><StatTokenNameSettingsFields settings={room.settings} disabled={room.loading||room.saving} savePatch={room.savePatch}/>{room.error?<p role="alert" className="core-ws-error">{t("stats.settings.error")}</p>:null}</section>;
}
