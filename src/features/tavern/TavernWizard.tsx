import {useState} from "react";
import {ArrowLeft,ArrowRight,Dices,Save,Trash2} from "lucide-react";
import {useI18n} from "../../i18n";
import {SectionTabs} from "../../shared/components/SectionTabs";
import {ModalDialog} from "../../shared/components/ModalDialog";
import {categories,kinds,standings,createTavern,formatTavernPrice,type Tavern,type TavernCategory} from "./tavernModel";
import {defaultAppearance,defaultAmbience,ambientCrowds,tavernThemes,normalizeAppearance,normalizeAmbience,type TavernTheme} from "./tavernMediaModel";
import {emptyLife,normalizeLifeRegister,type TavernLifeEntry} from "./tavernLifeModel";
import {generateIdentity,generateMenu,generateRolePerson} from "./tavernWizardModel";
import {MenuEditor} from "./TavernMenuEditor";
import {TavernNpcList} from "./TavernNpcList";
type Baseline={tavern:Tavern;people:TavernLifeEntry["people"];rumors:TavernLifeEntry["rumors"]};
export function TavernWizard({roomId,available,initial,initialLife,busy,onCancel,onSave,onDelete}:{roomId:string;available:boolean;initial?:Tavern;initialLife?:TavernLifeEntry;busy:boolean;onCancel:()=>void;onSave:(t:Tavern,e:TavernLifeEntry,base?:Baseline)=>Promise<boolean>;onDelete?:()=>Promise<boolean>}){
 const {t,language}=useI18n(),tr=(k:string)=>t("tavern."+k);
 const [draft,setDraft]=useState<Tavern>(()=>initial??createTavern("",tr("currencyDefault")));
 const [entry,setEntry]=useState<TavernLifeEntry>(()=>initialLife??emptyLife(draft.id));
 const [base]=useState<Baseline|undefined>(()=>initial?{tavern:initial,people:initialLife?.people??[],rumors:initialLife?.rumors??[]}:undefined);
 const [step,setStep]=useState(1),[category,setCategory]=useState<TavernCategory>("meal"),[error,setError]=useState(false),[confirm,setConfirm]=useState<"cancel"|"delete"|"menu"|null>(null);
 const appearance=draft.appearance??defaultAppearance(),ambience=draft.ambience??defaultAmbience();
 const patch=(p:Partial<Tavern>)=>setDraft(d=>({...d,...p}));
 const run=async(change:(entry:TavernLifeEntry)=>TavernLifeEntry)=>{try{const next=normalizeLifeRegister({version:1,establishments:[change(entry)]}).establishments[0];setEntry(next);return true;}catch{return false;}};
 const save=async()=>{
  if(!draft.name.trim()||!draft.currency.trim())return;
  try{const next={...draft,appearance:normalizeAppearance(appearance),...(draft.ambience?{ambience:normalizeAmbience(ambience)}:{})};setError(false);await onSave(next,entry,base);}catch{setError(true);}
 };
 const steps=["wizardType","wizardIdentity","wizardPeople","wizardMenu"];
 return <>
 <section className="core-ws-surface"><div className="core-ws-line"><h2>{tr(initial?"wizardEdit":"wizardCreate")}</h2><strong>{t("tavern.wizardStep",{step})}</strong></div><div className="tavern-wizard-steps" aria-hidden="true">{steps.map((s,i)=><span key={s} data-done={i<step}/>)}</div><h2>{tr(steps[step-1])}</h2><p>{tr("wizardDraft")}</p></section>
 {step===1?<section className="core-ws-surface">
 <label>{tr("kind")}<select value={draft.kind} onChange={e=>patch({kind:e.target.value as Tavern["kind"]})}>{kinds.map(k=><option key={k} value={k}>{tr("kind."+k)}</option>)}</select></label>
 <label>{tr("standing")}<select value={draft.standing} onChange={e=>patch({standing:e.target.value as Tavern["standing"]})}>{standings.map(k=><option key={k} value={k}>{tr("standing."+k)}</option>)}</select></label>
 <label>{tr("visualStyle")}<select value={appearance.theme} onChange={e=>patch({appearance:{...appearance,theme:e.target.value as TavernTheme}})}>{tavernThemes.map(k=><option key={k} value={k}>{tr("theme."+k)}</option>)}</select></label>
 </section>:null}
 {step===2?<section className="core-ws-surface"><button type="button" onClick={()=>patch(generateIdentity(draft,t))}><Dices size={16}/>{tr("wizardGenerate")}</button><p>{tr("wizardNameHint")}</p>
 <label>{tr("name")}<input required maxLength={100} value={draft.name} onChange={e=>patch({name:e.target.value})}/></label>
 <label>{tr("subtitle")}<input maxLength={160} value={draft.subtitle} onChange={e=>patch({subtitle:e.target.value})}/></label>
 <details className="tavern-wizard-extra"><summary>{tr("wizardExtra")}</summary><button type="button" onClick={()=>patch({owner:generateRolePerson("staff",t).name,description:generateIdentity(draft,t).subtitle})}><Dices size={14}/>{tr("wizardGenerate")}</button><label>{tr("owner")}<input maxLength={100} value={draft.owner} onChange={e=>patch({owner:e.target.value})}/></label>
 <label>{tr("notes")}<textarea rows={3} maxLength={1000} value={draft.description} onChange={e=>patch({description:e.target.value})}/></label><label>{tr("currency")}<input required maxLength={12} value={draft.currency} onChange={e=>patch({currency:e.target.value})}/></label>
 <label>{tr("illustration")}<input type="url" maxLength={1500} value={appearance.imageUrl} onChange={e=>patch({appearance:{...appearance,imageUrl:e.target.value}})}/></label>
 <label>{tr("duration")} · {appearance.duration}s<input type="range" min={5} max={15} step={1} value={appearance.duration} onChange={e=>patch({appearance:{...appearance,duration:Number(e.target.value)}})}/></label>
 <p>{tr("ambientHint")}</p>{ambientCrowds.map(c=><label key={c}>{tr("crowd."+c)}<input type="url" maxLength={1500} value={ambience[c]} onChange={e=>patch({ambience:{...ambience,[c]:e.target.value}})}/></label>)}
 </details></section>:null}
 {step===3?<TavernNpcList roomId={roomId} available={available} entry={entry} busy={busy} run={run}/>:null}
 {step===4?<><section className="core-ws-surface"><button type="button" onClick={()=>draft.items.length?setConfirm("menu"):patch({items:generateMenu(draft,t)})}><Dices size={15}/>{tr("wizardGenerateMenu")}</button><p>{t("tavern.wizardCount",{count:draft.items.length})}</p></section><SectionTabs<TavernCategory> label={tr("wizardMenu")} value={category} onChange={setCategory} items={categories.map(id=>({id,label:tr("category."+id)}))}/><MenuEditor key={category} tavern={draft} category={category} busy={busy} price={n=>formatTavernPrice(n,draft.currency,language)} onSave={async item=>{setDraft(d=>({...d,items:d.items.some(i=>i.id===item.id)?d.items.map(i=>i.id===item.id?item:i):[...d.items,item]}));return true;}} onRemove={async id=>{setDraft(d=>({...d,items:d.items.filter(i=>i.id!==id)}));return true;}}/></>:null}
 {error?<p role="alert" className="core-ws-error">{tr("invalid")}</p>:null}
 <section className="core-ws-surface"><div className="core-ws-actions"><button type="button" disabled={busy||step===1} onClick={()=>setStep(s=>s-1)}><ArrowLeft size={14}/>{tr("wizardBack")}</button>{step<4?<button type="button" disabled={busy||step===2&&(!draft.name.trim()||!draft.currency.trim())} onClick={()=>setStep(s=>s+1)}>{tr("wizardNext")}<ArrowRight size={14}/></button>:<button type="button" disabled={busy||!draft.name.trim()||!draft.currency.trim()} onClick={()=>void save()}><Save size={14}/>{tr("wizardSave")}</button>}</div><div className="core-ws-actions"><button type="button" disabled={busy} onClick={()=>setConfirm("cancel")}>{tr("cancel")}</button>{onDelete?<button type="button" disabled={busy} className="core-ws-danger" onClick={()=>setConfirm("delete")}><Trash2 size={14}/>{tr("delete")}</button>:null}</div></section>
 {confirm?<ModalDialog label={tr(confirm==="menu"?"wizardGenerateMenu":confirm==="delete"?"delete":"cancel")} onClose={()=>{if(!busy)setConfirm(null);}}><div className="tgm-dialog__body"><p>{tr(confirm==="menu"?"wizardMenuConfirm":confirm==="delete"?"confirmDelete":"wizardDiscard")}</p></div><footer className="tgm-dialog__footer"><button type="button" disabled={busy} onClick={()=>setConfirm(null)}>{tr("wizardBack")}</button><button type="button" disabled={busy} onClick={()=>{if(confirm==="cancel")onCancel();else if(confirm==="delete")void onDelete?.().then(ok=>{if(!ok)setConfirm(null);});else{patch({items:generateMenu(draft,t)});setConfirm(null);}}}>{tr(confirm==="menu"?"wizardGenerateMenu":confirm==="delete"?"delete":"cancel")}</button></footer></ModalDialog>:null}
 </>;
}
