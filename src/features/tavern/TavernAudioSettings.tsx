import {useEffect,useState} from "react";
import {Volume2} from "lucide-react";
import {useI18n} from "../../i18n";
import {normalizeAudioSettings,TAVERN_AUDIO_KEY} from "./tavernMediaModel";
import {requestTavernAmbience,readTavernAudioSettings,saveTavernAudioSettings} from "./tavernMediaLive";
export function TavernAudioSettings({roomId}:{roomId?:string}={}){
 const {t}=useI18n(),tr=(k:string)=>t("tavern."+k);
 const [settings,setSettings]=useState(readTavernAudioSettings),[error,setError]=useState(false),[requested,setRequested]=useState(false),[busy,setBusy]=useState(false);
 useEffect(()=>{const refresh=(e:StorageEvent)=>{if(e.key===null||e.key===TAVERN_AUDIO_KEY)setSettings(readTavernAudioSettings());};window.addEventListener("storage",refresh);return()=>window.removeEventListener("storage",refresh);},[]);
 const change=(patch:Partial<typeof settings>)=>{try{const next=normalizeAudioSettings({...settings,...patch});saveTavernAudioSettings(next);setSettings(next);setError(false);}catch{setError(true);}};
 return <section className="core-ws-surface"><h2><Volume2 size={16}/> {tr("ambientControls")}</h2><label>{tr("ambientVolume")} · {Math.round(settings.volume*100)}%<input type="range" min={0} max={100} step={5} value={Math.round(settings.volume*100)} onChange={e=>change({volume:Number(e.target.value)/100})}/></label>
 <label className="tavern-check"><input type="checkbox" checked={settings.muted} onChange={e=>change({muted:e.target.checked})}/>{tr("ambientMute")}</label><p>{tr("ambientLocal")}</p>{roomId?<><button type="button" disabled={busy} onClick={()=>{setBusy(true);setRequested(false);setError(false);void requestTavernAmbience(roomId).then(()=>setRequested(true)).catch(()=>setError(true)).finally(()=>setBusy(false));}}>{tr("ambientSync")}</button>{requested?<p role="status">{tr("ambientSyncSent")}</p>:null}</>:null}{error?<p role="alert">{tr("error")}</p>:null}</section>;
}
