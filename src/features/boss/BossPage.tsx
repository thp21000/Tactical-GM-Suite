import {useEffect,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {Crown,Eye,EyeOff,Save,Trash2} from "lucide-react";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribePlayerChange} from "../../core/obr/sdkEvents";
import {useI18n} from "../../i18n";
import {useAppPreferences} from "../../core/preferences/AppPreferencesProvider";
import {MODULE_IDS} from "../../core/constants/ids";
import {ModalDialog} from "../../shared/components/ModalDialog";
import {observeBossScene,type BossScene,type SceneBoss} from "./bossScene";
import {bossStyles,bossStyleAccents,normalizeBossProfile,safeBossImage,type BossProfile} from "./bossModel";
import {saveBossProfile,removeBossMode,enrollBoss} from "./bossActions";
import {isCombatActive} from "../initiative/services/initiativeEncounter";
import {BossTitle,BossHealthBar} from "./BossVisual";
import "../../shared/styles/coreWorkspace.css";
import "./boss.css";

function BossEditor({boss,encounter,onRemove}:{boss:SceneBoss;encounter:BossScene["encounter"];onRemove:()=>void}){
 const {t}=useI18n();
 const [draft,setDraft]=useState<BossProfile>(boss.profile);
 const [saved,setSaved]=useState(JSON.stringify(boss.profile)),[busy,setBusy]=useState(false),[error,setError]=useState(""),[preview,setPreview]=useState(false),[confirm,setConfirm]=useState(false);
 const dirty=JSON.stringify(draft)!==saved;
 useEffect(()=>{if(!dirty&&!busy){setDraft(boss.profile);setSaved(JSON.stringify(boss.profile));}},[boss.profile,dirty,busy]);
 const patch=(value:Partial<BossProfile>)=>setDraft(p=>({...p,...value}));
 const valid=normalizeBossProfile(draft);
 const example={...boss,profile:draft,image:safeBossImage(draft.imageUrl)||boss.tokenImage,ratio:boss.ratio??0.72};
 const participant=encounter?.participants.find(p=>p.sourceItemId===boss.id);
 const needsRepair=!boss.tracked||!participant;
 async function repair(){if(busy)return;setBusy(true);setError("");try{await enrollBoss(boss.id);}catch{setError(t("boss.saveError"));}finally{setBusy(false);}}
 async function save(){
  if(!valid||busy)return;
  setBusy(true);setError("");
  try{await saveBossProfile(boss.id,valid);setSaved(JSON.stringify(valid));setDraft(valid);}
  catch{setError(t("boss.saveError"));}finally{setBusy(false);}
 }
 async function remove(){setBusy(true);setError("");try{await removeBossMode(boss.id);onRemove();}catch{setError(t("boss.saveError"));}finally{setBusy(false);setConfirm(false);}}
 return <section className="core-ws-surface boss-editor">
  <div className="core-ws-line"><strong>{boss.sourceName}</strong><span>{boss.visible?<Eye size={14}/>:<EyeOff size={14}/>} {t(boss.visible?"boss.visible":"boss.hidden")}</span></div>
  {needsRepair?<><p className="core-ws-error">{t("boss.unlinked")}</p><button type="button" disabled={busy||!encounter||isCombatActive(encounter)} onClick={()=>void repair()}>{t("boss.repair")}</button></>:null}
  <label>{t("boss.name")}<input value={draft.name} maxLength={100} onChange={e=>patch({name:e.target.value})}/></label>
  <label>{t("boss.subtitle")}<input value={draft.subtitle} maxLength={160} onChange={e=>patch({subtitle:e.target.value})}/></label>
  <label>{t("boss.image")}<input type="url" maxLength={1500} placeholder="https://…" value={draft.imageUrl} onChange={e=>patch({imageUrl:e.target.value})}/><small>{t("boss.imageHelp")}</small></label>
  <div className="boss-fields">
   <label>{t("boss.style")}<select value={draft.style} onChange={e=>{const style=e.target.value as BossProfile["style"];patch({style,accent:bossStyleAccents[style]});}}>{bossStyles.map(s=><option key={s} value={s}>{t("boss.style."+s)}</option>)}</select></label>
   <label>{t("boss.color")}<input type="color" value={draft.accent} onChange={e=>patch({accent:e.target.value})}/></label>
   <label>{t("boss.duration")}<select value={draft.duration} onChange={e=>patch({duration:Number(e.target.value)})}>{[10,11,12,13,14,15].map(n=><option key={n} value={n}>{n} s</option>)}</select></label>
   <label>{t("boss.position")}<select value={draft.position} onChange={e=>patch({position:e.target.value as BossProfile["position"]})}><option value="top">{t("boss.top")}</option><option value="bottom">{t("boss.bottom")}</option></select></label>
  </div>
  <label>{t("boss.healthDisplay")}<select value={draft.healthBar?draft.healthMode:"off"} onChange={e=>{const mode=e.target.value;patch({healthBar:mode!=="off",healthMode:mode==="text"?"text":"bar"});}}><option value="bar">{t("boss.healthBar")}</option><option value="text">{t("boss.healthText")}</option><option value="off">{t("boss.healthOff")}</option></select></label>
  <p>{boss.hp?t("boss.hp",{current:boss.hp.current,max:boss.hp.max}):t("boss.noHp")}</p>
  <div className="boss-preview">{draft.position==="top"?<BossHealthBar boss={example} label={t("boss.healthBar")}/>:null}<BossTitle boss={example}/>{draft.position==="bottom"?<BossHealthBar boss={example} label={t("boss.healthBar")}/>:null}</div>
  <div className="core-ws-actions">
   <button type="button" className="boss-primary" disabled={busy||!valid||!dirty} onClick={()=>void save()}><Save size={14}/> {t("boss.save")}</button>
   <button type="button" disabled={!valid||busy} onClick={()=>setPreview(true)}><Eye size={14}/> {t("boss.preview")}</button>
   <button type="button" className="core-ws-danger" disabled={busy} onClick={()=>setConfirm(true)}><Trash2 size={14}/> {t("boss.remove")}</button>
  </div>
  {!valid?<p className="core-ws-error">{t("boss.invalid")}</p>:null}{error?<p role="alert" className="core-ws-error">{error}</p>:null}
  {preview?<ModalDialog label={t("boss.preview")} onClose={()=>setPreview(false)} maxWidth={520}><div className="tgm-dialog__body boss-preview">{draft.position==="top"?<BossHealthBar boss={example} label={t("boss.healthBar")}/>:null}<BossTitle boss={example}/>{draft.position==="bottom"?<BossHealthBar boss={example} label={t("boss.healthBar")}/>:null}</div><footer className="tgm-dialog__footer"><button type="button" onClick={()=>setPreview(false)}>{t("boss.close")}</button></footer></ModalDialog>:null}
  {confirm?<ModalDialog label={t("boss.remove")} onClose={()=>{if(!busy)setConfirm(false);}}><div className="tgm-dialog__body"><p>{t("boss.removeHelp")}</p></div><footer className="tgm-dialog__footer"><button type="button" data-dialog-initial-focus disabled={busy} onClick={()=>setConfirm(false)}>{t("boss.cancel")}</button><button type="button" className="core-ws-danger" disabled={busy} onClick={()=>void remove()}>{t("boss.remove")}</button></footer></ModalDialog>:null}
 </section>;
}
export default function BossPage({obr}:{obr:ObrReadyState}){
 const {t}=useI18n(),{moduleStates}=useAppPreferences();
 const [scene,setScene]=useState<BossScene>({ready:false,encounter:null,bosses:[]}),[gm,setGm]=useState(false),[roleKnown,setRoleKnown]=useState(false),[selected,setSelected]=useState(""),[error,setError]=useState(false);
 useEffect(()=>{
  if(!obr.isReady)return;
  let alive=true,off=()=>{},revision=0;
  const role=(value:string)=>{if(!alive)return;setRoleKnown(true);setGm(value==="GM");off();off=()=>{};if(value==="GM")off=observeBossScene(s=>{if(alive){setScene(s);setError(false);}},()=>{if(alive)setError(true);});else setScene({ready:false,encounter:null,bosses:[]});};
  let previous:string|undefined;
  const update=(value:string)=>{if(previous===value)return;previous=value;role(value);};
  const offRole=subscribePlayerChange(p=>{revision++;update(p.role);});
  const initial=revision;
  void OBR.player.getRole().then(r=>{if(alive&&initial===revision)update(r);}).catch(()=>{if(alive)setError(true);});
  return()=>{alive=false;off();offRole();};
 },[obr.isReady]);
 const boss=scene.bosses.find(b=>b.id===selected)??scene.bosses[0];
 return <div className="core-ws boss-workspace">
  <header className="core-ws-heading"><div><h1>{t("boss.title")}</h1><p>{t("boss.description")}</p></div><Crown size={22} aria-hidden="true"/></header>
  {!moduleStates[MODULE_IDS.STATS]||!moduleStates[MODULE_IDS.INITIATIVE]?<p className="core-ws-error">{t("boss.dependencies")}</p>:null}
  {error?<p role="alert" className="core-ws-error">{t("boss.saveError")}</p>:null}
  {!obr.isAvailable?<p>{t("boss.requiresObr")}</p>:!roleKnown?<p>{t("boss.loading")}</p>:!gm?<p>{t("boss.gmOnly")}</p>:!scene.ready?<p>{t("boss.loading")}</p>:!boss?<section className="core-ws-surface"><p>{t("boss.empty")}</p></section>:<>
   <label className="boss-select">{t("boss.select")}<select value={boss.id} onChange={e=>setSelected(e.target.value)}>{scene.bosses.map(b=><option key={b.id} value={b.id}>{b.profile.name}</option>)}</select></label>
   <BossEditor key={boss.id} boss={boss} encounter={scene.encounter} onRemove={()=>setSelected("")}/>
  </>}
 </div>;
}
