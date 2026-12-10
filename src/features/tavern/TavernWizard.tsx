import {themeData,standingData} from "./generators/establishments";
import {GenerateField} from "./GenerateField";
import "./tavernImmersion.css";
import {coinCode,COIN_FACTORS} from "../../core/currency/coins";
import {lazy,Suspense,useState} from "react";
import {ArrowLeft,ArrowRight,Save,Trash2} from "lucide-react";
import {useI18n} from "../../i18n";
import {SectionTabs} from "../../shared/components/SectionTabs";
import {ModalDialog} from "../../shared/components/ModalDialog";
import {MAX_ITEMS,categories,eras,kindsForEra,tavernEra,standings,createTavern,defaultEconomy,formatTavernPrice,type Tavern,type TavernCategory,type TavernEra} from "./tavernModel";
import {defaultAppearance,themesForEra,defaultThemeForEra,normalizeAppearance,type TavernTheme} from "./tavernMediaModel";
import {emptyLife,normalizeLifeRegister,type TavernLifeEntry} from "./tavernLifeModel";
import {contextualIdentity} from "./generators/identityGenerator";
const MenuEditor=lazy(()=>import("./TavernMenuEditor").then(m=>({default:m.MenuEditor})));
const TavernNpcList=lazy(()=>import("./TavernNpcList").then(m=>({default:m.TavernNpcList})));
type Baseline={tavern:Tavern;people:TavernLifeEntry["people"];rumors:TavernLifeEntry["rumors"]};
export function TavernWizard({roomId,available,initial,initialLife,busy,onCancel,onSave,onDelete}:{roomId:string;available:boolean;initial?:Tavern;initialLife?:TavernLifeEntry;busy:boolean;onCancel:()=>void;onSave:(t:Tavern,e:TavernLifeEntry,base?:Baseline)=>Promise<boolean>;onDelete?:()=>Promise<boolean>}){
 const {t,language}=useI18n(),tr=(k:string)=>t("tavern."+k);
 const [draft,setDraft]=useState<Tavern>(()=>{if(!initial)return createTavern("","po");const code=coinCode(initial.currency);if(!code||code==="po")return initial;const factor=COIN_FACTORS[code];const items=initial.items.map(i=>({...i,price:i.price*factor/100}));return items.every(i=>Number.isSafeInteger(i.price))?{...initial,currency:"po",items}:initial;});
 const [entry,setEntry]=useState<TavernLifeEntry>(()=>initialLife??emptyLife(draft.id));
 const [base]=useState<Baseline|undefined>(()=>initial?{tavern:initial,people:initialLife?.people??[],rumors:initialLife?.rumors??[]}:undefined);
 const [step,setStep]=useState(1),[category,setCategory]=useState<TavernCategory>("meal"),[error,setError]=useState(false),[confirm,setConfirm]=useState<"cancel"|"delete"|null>(null);
 const [era,setEra]=useState<TavernEra|"">(()=>initial?tavernEra(initial.kind):"");
 const [kindChosen,setKindChosen]=useState(!!initial);
 const availableKinds=era?kindsForEra(era,initial?.kind==="relay"):[];
 const validKind=kindChosen&&availableKinds.includes(draft.kind);
 const appearance=draft.appearance??defaultAppearance();
 const availableThemes=era?themesForEra(era,initial&&tavernEra(initial.kind)===era?initial.appearance?.theme??"rustic":undefined):[];
 const patch=(p:Partial<Tavern>)=>setDraft(d=>({...d,...p}));
 const run=async(change:(entry:TavernLifeEntry)=>TavernLifeEntry)=>{try{const next=normalizeLifeRegister({version:1,establishments:[change(entry)]}).establishments[0];setEntry(next);return true;}catch{return false;}};
 const save=async()=>{
  if(!validKind||!draft.name.trim()||!draft.currency.trim())return;
  try{const next={...draft,appearance:normalizeAppearance(appearance)};setError(false);await onSave(next,entry,base);}catch{setError(true);}
 };
 const steps=["wizardType","wizardIdentity","wizardPeople","wizardMenu"];
 return <>
 <section className="core-ws-surface"><div className="core-ws-line"><h2>{tr(initial?"wizardEdit":"wizardCreate")}</h2><strong>{t("tavern.wizardStep",{step})}</strong></div><div className="tavern-wizard-steps" aria-hidden="true">{steps.map((s,i)=><span key={s} data-done={i<step}/>)}</div><h2>{tr(steps[step-1])}</h2><p>{tr("wizardDraft")}</p></section>
 {step===1?<section className="core-ws-surface">
 <label>{tr("era")}<select value={era} onChange={e=>{const next=e.target.value as TavernEra;setEra(next);setKindChosen(false);patch({appearance:{...appearance,theme:defaultThemeForEra(next)}});}}><option value="" disabled>{tr("chooseEra")}</option>{eras.map(k=><option key={k} value={k}>{tr("era."+k)}</option>)}</select></label>
 <label>{tr("kind")}<select disabled={!era} value={validKind?draft.kind:""} onChange={e=>{const kind=e.target.value as Tavern["kind"];if(availableKinds.includes(kind)){patch({kind});setKindChosen(true);}}}><option value="" disabled>{tr("chooseKind")}</option>{availableKinds.map(k=><option key={k} value={k}>{tr("kind."+k)}</option>)}</select></label>
 <label>{tr("standing")}<select value={draft.standing} onChange={e=>patch({standing:e.target.value as Tavern["standing"]})}>{standings.map(k=><option key={k} value={k}>{tr("standing."+k)}</option>)}</select></label>
 <p>{standingData[draft.standing].clientele[language]}</p><details><summary>{tr("economyProfile")}</summary>{(["priceMultiplier","customHundredthsPerCopper","formulaDiscount"] as const).map(key=><label key={key}>{tr("economy."+key)}<input type="number" step="any" min={key==="formulaDiscount"?0:.01} max={key==="customHundredthsPerCopper"?100000:100} value={(draft.economy??defaultEconomy())[key]} onChange={e=>{const value=Number(e.target.value),min=key==="formulaDiscount"?0:.01,max=key==="customHundredthsPerCopper"?100000:100;if(e.target.value!==""&&Number.isFinite(value)&&value>=min&&value<=max)patch({economy:{...(draft.economy??defaultEconomy()),[key]:value}});}}/></label>)}<p>{tr("economyHint")}</p><button type="button" onClick={()=>patch({economy:undefined})}>{tr("economyReset")}</button></details>
 <label>{tr("visualStyle")}<select disabled={!era} value={era?appearance.theme:""} onChange={e=>patch({appearance:{...appearance,theme:e.target.value as TavernTheme}})}><option value="" disabled>{tr("chooseTheme")}</option>{availableThemes.map(k=><option key={k} value={k}>{tr("theme."+k)}</option>)}</select></label>
 {era?<><p>{themeData[appearance.theme].decor[language]}</p><div className="tavern-theme-sample" data-tavern-theme={appearance.theme} data-tavern-standing={draft.standing}><strong>{tr("theme."+appearance.theme)}</strong><small>{tr("standing."+draft.standing)}</small></div></>:null}
 </section>:null}
 {step===2?<section className="core-ws-surface"><p>{tr("wizardNameHint")}</p>
 <GenerateField label={tr("name")} generate={()=>patch({name:contextualIdentity(draft,language).name})}><input required maxLength={100} value={draft.name} onChange={e=>patch({name:e.target.value})}/></GenerateField>
 <GenerateField label={tr("subtitle")} generate={()=>patch({subtitle:contextualIdentity(draft,language).subtitle})}><input maxLength={160} value={draft.subtitle} onChange={e=>patch({subtitle:e.target.value})}/></GenerateField>
 <GenerateField label={tr("placeDescription")} generate={()=>patch({description:contextualIdentity(draft,language).description})}><textarea rows={5} maxLength={1000} value={draft.description} onChange={e=>patch({description:e.target.value})}/></GenerateField>
 </section>:null}
 {step===3?<Suspense fallback={<p role="status">{tr("loading")}</p>}><TavernNpcList tavern={draft} roomId={roomId} available={available} entry={entry} busy={busy} run={run}/></Suspense>:null}
 {step===4?<><section className="core-ws-surface"><p>{t("tavern.wizardCount",{count:draft.items.length})}</p></section><SectionTabs<TavernCategory> label={tr("wizardMenu")} value={category} onChange={setCategory} items={categories.map(id=>({id,label:tr("category."+id)}))}/><Suspense fallback={<p role="status">{tr("loading")}</p>}><MenuEditor key={category} tavern={draft} category={category} busy={busy} price={n=>formatTavernPrice(n,draft.currency,language)} onSave={async item=>{setDraft(d=>({...d,items:d.items.some(i=>i.id===item.id)?d.items.map(i=>i.id===item.id?item:i):d.items.length<MAX_ITEMS?[...d.items,item]:d.items}));return true;}} onRemove={async id=>{setDraft(d=>({...d,items:d.items.filter(i=>i.id!==id)}));return true;}}/></Suspense></>:null}
 {error?<p role="alert" className="core-ws-error">{tr("invalid")}</p>:null}
 <section className="core-ws-surface"><div className="core-ws-actions"><button type="button" disabled={busy||step===1} onClick={()=>setStep(s=>s-1)}><ArrowLeft size={14}/>{tr("wizardBack")}</button>{step<4?<button type="button" disabled={busy||step===1&&!validKind||step===2&&(!draft.name.trim()||!draft.currency.trim())} onClick={()=>setStep(s=>s+1)}>{tr("wizardNext")}<ArrowRight size={14}/></button>:<button type="button" disabled={busy||!validKind||!draft.name.trim()||!draft.currency.trim()} onClick={()=>void save()}><Save size={14}/>{tr("wizardSave")}</button>}</div><div className="core-ws-actions"><button type="button" disabled={busy} onClick={()=>setConfirm("cancel")}>{tr("cancel")}</button>{onDelete?<button type="button" disabled={busy} className="core-ws-danger" onClick={()=>setConfirm("delete")}><Trash2 size={14}/>{tr("delete")}</button>:null}</div></section>
 {confirm?<ModalDialog label={tr(confirm==="delete"?"delete":"cancel")} onClose={()=>{if(!busy)setConfirm(null);}}><div className="tgm-dialog__body"><p>{tr(confirm==="delete"?"confirmDelete":"wizardDiscard")}</p></div><footer className="tgm-dialog__footer"><button type="button" disabled={busy} onClick={()=>setConfirm(null)}>{tr("wizardBack")}</button><button type="button" disabled={busy} onClick={()=>{if(confirm==="cancel")onCancel();else if(confirm==="delete")void onDelete?.().then(ok=>{if(!ok)setConfirm(null);});}}>{tr(confirm==="delete"?"delete":"cancel")}</button></footer></ModalDialog>:null}
 </>;
}
