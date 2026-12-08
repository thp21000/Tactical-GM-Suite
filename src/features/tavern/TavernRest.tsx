import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {Heart,RefreshCw} from "lucide-react";
import {useI18n} from "../../i18n";
import {useAppPreferences} from "../../core/preferences/AppPreferencesProvider";
import {subscribeSceneItems,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {MODULE_IDS} from "../../core/constants/ids";
import {readInitiativeState,subscribeToInitiativeState} from "../initiative/services/initiativeStorage";
import {isCombatActive} from "../initiative/services/initiativeEncounter";
import {ModalDialog} from "../../shared/components/ModalDialog";
import {restTargets,applyTavernRest,type RestTarget} from "./tavernRestActions";
import {restRecovery,type RestInput} from "./tavernRestModel";
import type {GameSystemPreference} from "../../core/config/appOptions";
export function TavernRest({roomId,available}:{roomId:string;available:boolean}){
 const {t}=useI18n(),tr=(k:string)=>t("tavern."+k);
 const {gameSystem,moduleStates}=useAppPreferences();
 const enabled=available&&moduleStates[MODULE_IDS.STATS];
 const [targets,setTargets]=useState<RestTarget[]>([]),[ready,setReady]=useState(false),[combat,setCombat]=useState(true),[reload,setReload]=useState(0);
 const [selected,setSelected]=useState(""),[level,setLevel]=useState(""),[constitution,setConstitution]=useState(""),[manual,setManual]=useState("");
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[saved,setSaved]=useState(false),[confirm,setConfirm]=useState<{target:RestTarget;input:RestInput;system:GameSystemPreference;epoch:number}|null>(null);
 const epoch=useRef(0),live=useRef(false),pending=useRef(false);
 useEffect(()=>{
  live.current=true;++epoch.current;let active=true,sceneReady=false,revision=0,itemRevision=0,combatRevision=0;
  setTargets([]);setReady(false);setCombat(true);setConfirm(null);
  if(!enabled)return()=>{live.current=false;epoch.current++;};
  const valid=()=>active&&OBR.isReady&&OBR.room.id===roomId;
  const load=async(value:boolean)=>{
   const run=++revision,itemsRun=++itemRevision;sceneReady=value;setTargets([]);setReady(false);setCombat(true);setConfirm(null);
   if(!value)return;
   try{
    if(await OBR.player.getRole()!=="GM")return;
    const cRun=++combatRevision;
    const [items,state]=await Promise.all([OBR.scene.items.getItems(),readInitiativeState()]);
    if(valid()&&sceneReady&&run===revision){if(itemsRun===itemRevision){setTargets(restTargets(items));setReady(true);}if(cRun===combatRevision)setCombat(isCombatActive(state));}
   }catch{if(valid()&&run===revision)setError("restError");}
  };
  const offReady=subscribeSceneReady(value=>{epoch.current++;void load(value);});
  const offItems=subscribeSceneItems(items=>{if(valid()&&sceneReady){itemRevision++;setTargets(restTargets(items));setReady(true);}});
  const offCombat=subscribeToInitiativeState(state=>{if(valid()&&sceneReady){combatRevision++;setCombat(isCombatActive(state));}});
  const initial=revision;
  void OBR.scene.isReady().then(value=>{if(valid()&&initial===revision)void load(value);}).catch(()=>{if(valid())setError("restError");});
  return()=>{active=false;live.current=false;epoch.current++;offReady();offItems();offCombat();};
 },[roomId,enabled,reload]);
 const target=targets.find(x=>x.itemId===selected)??targets[0];
 useEffect(()=>{setLevel("");setConstitution("");setManual("");setConfirm(null);},[target?.itemId,gameSystem]);
 const number=(s:string)=>s.trim()===""?undefined:Number(s);
 const input={level:number(level),constitution:number(constitution),amount:number(manual)};
 const amount=target?restRecovery(gameSystem,target.current,target.max,input):undefined;
 const apply=async()=>{
  if(!confirm||pending.current)return;
  const snapshot=confirm;pending.current=true;setBusy(true);setSaved(false);setError("");
  try{
   await applyTavernRest(roomId,snapshot.target,snapshot.system,snapshot.input,()=>live.current&&epoch.current===snapshot.epoch);
   if(live.current){setSaved(true);setConfirm(null);setReload(r=>r+1);}
  }catch{if(live.current){setError("restError");setConfirm(null);setReload(r=>r+1);}}
  finally{pending.current=false;if(live.current)setBusy(false);}
 };
 return <section className="core-ws-surface"><h2><Heart size={16}/> {tr("rest")}</h2><p>{tr("restHelp")}</p>
 <p>{tr(gameSystem==="PF2E"?"restPf":gameSystem==="DND5E"?"restDnd":"restGeneric")}</p><p>{tr("restEligibility")}</p>
 {error?<p role="alert" className="core-ws-error">{tr(error)}</p>:null}{saved?<p role="status">{tr("restDone")}</p>:null}
 <button type="button" disabled={busy||!enabled} onClick={()=>{setError("");setSaved(false);setReload(r=>r+1);}}><RefreshCw size={14}/> {tr("restRefresh")}</button>
 {!enabled||!ready?<p>{tr("restScene")}</p>:combat?<p>{tr("restCombat")}</p>:!target?<p>{tr("restNoPc")}</p>:<>
 <label>{tr("restChoose")}<select disabled={busy} value={target.itemId} onChange={e=>{setSelected(e.target.value);setLevel("");setConstitution("");setManual("");setSaved(false);}}>{targets.map(x=><option key={x.itemId} value={x.itemId}>{x.name} ({x.current}/{x.max})</option>)}</select></label>
 {gameSystem==="PF2E"?<div className="tavern-fields"><label>{tr("restLevel")}<input type="number" min={1} max={20} step={1} value={level} onChange={e=>setLevel(e.target.value)}/></label><label>{tr("restCon")}<input type="number" min={-10} max={20} step={1} value={constitution} onChange={e=>setConstitution(e.target.value)}/></label></div>:null}
 {gameSystem==="GENERIC"?<label>{tr("restAmount")}<input type="number" min={0} step={1} value={manual} onChange={e=>setManual(e.target.value)}/></label>:null}
 <div className="tavern-booking-summary"><div className="core-ws-line"><span>{tr("restBefore")}</span><strong>{target.current} / {target.max}</strong></div><div className="core-ws-line"><span>{tr("restAfter")}</span><strong>{amount===undefined?"—":target.current+amount+" / "+target.max}</strong></div></div>
 {target.current===0?<p>{tr("restZero")}</p>:target.current===target.max?<p>{tr("restFull")}</p>:null}
 <button type="button" disabled={busy||amount===undefined||amount<=0} onClick={()=>setConfirm({target,input,system:gameSystem,epoch:epoch.current})}>{tr("restApply")}</button>
 </>}
 {confirm?<ModalDialog label={tr("restApply")} onClose={()=>{if(!busy)setConfirm(null);}}><div className="tgm-dialog__body"><strong>{confirm.target.name}</strong><p>{tr("restConfirm")}</p><p>{confirm.target.current} → {confirm.target.current+(restRecovery(confirm.system,confirm.target.current,confirm.target.max,confirm.input)??0)} / {confirm.target.max}</p></div><footer className="tgm-dialog__footer"><button type="button" disabled={busy} onClick={()=>setConfirm(null)}>{tr("cancel")}</button><button type="button" disabled={busy} onClick={()=>void apply()}>{tr("restApply")}</button></footer></ModalDialog>:null}
 </section>;
}
