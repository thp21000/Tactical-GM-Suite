import {themeData,standingData} from "./generators/establishments";
import {useEffect,useRef,useState} from "react";
import {Music,Image,Volume2,Play,Square,Save} from "lucide-react";
import {useI18n} from "../../i18n";
import {defaultAppearance,defaultAmbience,normalizeAppearance,normalizeAmbience,normalizeAudioSettings,ambientCrowds,themesForEra,TAVERN_AUDIO_KEY,type TavernAppearance,type TavernAmbience,type TavernTheme} from "./tavernMediaModel";
import {readTavernAudioSettings,saveTavernAudioSettings,showTavernArrival,playTavernAmbience,stopTavernAmbience} from "./tavernMediaLive";
import {readLifeRegister} from "./tavernLifeStorage";
import {lifeStorageKey} from "./tavernLifeModel";
import {tavernEra,type Tavern} from "./tavernModel";
import {TavernArrivalVisual} from "./TavernArrivalVisual";
export function TavernAudioSettings(){
 const {t}=useI18n(),tr=(k:string)=>t("tavern."+k);
 const [settings,setSettings]=useState(readTavernAudioSettings),[error,setError]=useState(false);
 useEffect(()=>{const refresh=(e:StorageEvent)=>{if(e.key===null||e.key===TAVERN_AUDIO_KEY)setSettings(readTavernAudioSettings());};window.addEventListener("storage",refresh);return()=>window.removeEventListener("storage",refresh);},[]);
 const change=(patch:Partial<typeof settings>)=>{try{const next=normalizeAudioSettings({...settings,...patch});saveTavernAudioSettings(next);setSettings(next);setError(false);}catch{setError(true);}};
 return <section className="core-ws-surface"><h2><Volume2 size={16}/> {tr("ambientControls")}</h2><label>{tr("ambientVolume")} · {Math.round(settings.volume*100)}%<input type="range" min={0} max={100} step={5} value={Math.round(settings.volume*100)} onChange={e=>change({volume:Number(e.target.value)/100})}/></label>
 <label className="tavern-check"><input type="checkbox" checked={settings.muted} onChange={e=>change({muted:e.target.checked})}/>{tr("ambientMute")}</label><p>{tr("ambientLocal")}</p>{error?<p role="alert">{tr("error")}</p>:null}</section>;
}
export function TavernImmersion({roomId,available,tavern,busy,onSave,readOnly=false}:{roomId:string;available:boolean;tavern:Tavern;busy:boolean;onSave:(a:TavernAppearance,b:TavernAmbience)=>Promise<boolean>;readOnly?:boolean}){
 const {t,language}=useI18n(),tr=(k:string)=>t("tavern."+k);
 const [appearance,setAppearance]=useState(()=>tavern.appearance??defaultAppearance()),[ambience,setAmbience]=useState(()=>tavern.ambience??defaultAmbience());
 const [error,setError]=useState(false),[sent,setSent]=useState(false),[sending,setSending]=useState(false),[crowd,setCrowd]=useState<"empty"|"quiet"|"lively"|"full">("quiet");
 const lock=useRef(false);
 useEffect(()=>{
  const refresh=()=>{try{setCrowd(readLifeRegister(roomId).establishments.find(e=>e.tavernId===tavern.id)?.crowd??"quiet");}catch{setError(true);}};
  refresh();const storage=(e:StorageEvent)=>{if(e.key===null||e.key===lifeStorageKey(roomId))refresh();};window.addEventListener("storage",storage);return()=>window.removeEventListener("storage",storage);
 },[roomId,tavern.id]);
 const dirty=JSON.stringify(appearance)!==JSON.stringify(tavern.appearance??defaultAppearance())||JSON.stringify(ambience)!==JSON.stringify(tavern.ambience??defaultAmbience());
 let preview:TavernAppearance|undefined;try{preview=normalizeAppearance({...appearance,imageUrl:tavern.appearance?.imageUrl??""});}catch{/* invalid input not loaded */}
 const action=async(fn:()=>Promise<unknown>)=>{if(lock.current)return;lock.current=true;setSending(true);setError(false);setSent(false);try{await fn();setSent(true);}catch{setError(true);}finally{lock.current=false;setSending(false);}};
 const save=async()=>{if(busy||sending)return;setError(false);try{if(!await onSave(normalizeAppearance(appearance),normalizeAmbience(ambience)))setError(true);}catch{setError(true);}};
 return <>
 {!readOnly?<section className="core-ws-surface"><h2><Image size={16}/> {tr("appearance")}</h2><label>{tr("visualStyle")}<select value={appearance.theme} onChange={e=>setAppearance(a=>({...a,theme:e.target.value as TavernTheme}))}>{themesForEra(tavernEra(tavern.kind),tavern.appearance?.theme??"rustic").map(theme=><option key={theme} value={theme}>{tr("theme."+theme)}</option>)}</select></label>
 <label>{tr("illustration")}<input type="url" maxLength={1500} placeholder="https://" value={appearance.imageUrl} onChange={e=>setAppearance(a=>({...a,imageUrl:e.target.value}))}/></label><p>{tr("illustrationHint")}</p><p>{themeData[appearance.theme].decor[language]}</p><p>{standingData[tavern.standing].clientele[language]}</p>
 <label>{tr("duration")} · {appearance.duration}s<input type="range" min={5} max={15} step={1} value={appearance.duration} onChange={e=>setAppearance(a=>({...a,duration:Number(e.target.value)}))}/></label>
 <h3>{tr("previewArrival")}</h3>{preview?<TavernArrivalVisual name={tavern.name} subtitle={tavern.subtitle} appearance={preview} standing={tavern.standing} preview/>:null}<p>{tr("mediaNoAuto")}</p>
 </section>:null}
 <section className="core-ws-surface"><h2><Music size={16}/> {tr("ambient")}</h2>{!readOnly?<><p>{tr("ambientHint")}</p><p>{themeData[appearance.theme].ambience[language]}</p>{ambientCrowds.map(c=><label key={c}>{tr("crowd."+c)}<input type="url" maxLength={1500} placeholder="https://" value={ambience[c]} onChange={e=>setAmbience(a=>({...a,[c]:e.target.value}))}/></label>)}<p>{tr("mediaPrivacy")}</p>
 <button type="button" disabled={busy||sending||!dirty} onClick={()=>void save()}><Save size={14}/>{tr("save")}</button>{dirty?<p>{tr("mediaSaved")}</p>:null}</>:null}
 <p>{tr("ambientSelect")} : {tr("crowd."+crowd)}</p>{!ambience[crowd]?<p>{tr("ambientMissing")}</p>:null}<p>{tr("ambientFollow")}</p>
 <div className="core-ws-actions"><button type="button" disabled={!available||dirty||busy||sending} onClick={()=>void action(()=>showTavernArrival(roomId,tavern))}><Play size={14}/>{tr("showArrival")}</button><button type="button" disabled={!available||dirty||busy||sending} onClick={()=>void action(()=>playTavernAmbience(roomId,tavern))}><Music size={14}/>{tr("ambientPlay")}</button><button type="button" disabled={!available||sending} onClick={()=>void action(()=>stopTavernAmbience(roomId))}><Square size={14}/>{tr("ambientStop")}</button></div>
 {!available?<p>{tr("mediaNoScene")}</p>:null}{error?<p role="alert" className="core-ws-error">{tr("mediaError")}</p>:null}{sent?<p role="status">{tr("mediaSent")}</p>:null}<p>{tr("ambientBlocked")}</p></section>
 <TavernAudioSettings/>
 </>;
}
