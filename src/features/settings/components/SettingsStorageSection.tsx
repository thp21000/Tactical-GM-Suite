import {useState} from "react";
import {Trash2} from "lucide-react";
import {useI18n} from "../../../i18n";
import {useAppPreferences} from "../../../core/preferences/AppPreferencesProvider";
export function SettingsStorageSection({onReset}:{onReset:()=>void}){
  const {t}=useI18n();const {storageStatus}=useAppPreferences();
  const [armed,setArmed]=useState(false),[requested,setRequested]=useState(false);
  return <div className="core-ws-section">
    <p className="core-ws-muted">{t("settings.workspace.resetHelp")}</p>
    {armed?<div className="core-ws-actions"><button type="button" className="core-ws-danger" onClick={()=>{setArmed(false);setRequested(true);onReset();}}>{t("settings.workspace.confirmReset")}</button><button type="button" onClick={()=>setArmed(false)}>{t("settings.workspace.cancel")}</button></div>:
      <button type="button" className="core-ws-danger" onClick={()=>{setRequested(false);setArmed(true);}}><Trash2 size={15}/>{t("settings.workspace.reset")}</button>}
    {requested?<p role="status">{t(storageStatus==="saved"?"settings.workspace.resetDone":storageStatus==="error"?"settings.workspace.storageError":"settings.workspace.saving")}</p>:null}
  </div>;
}
