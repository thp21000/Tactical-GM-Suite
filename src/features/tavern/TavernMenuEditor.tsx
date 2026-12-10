import {coinCode,coinOptions,COIN_FACTORS,coinLabel,toCopper} from "../../core/currency/coins";
import {contextualMenuItem} from "./generators/menuGenerator";
import {useEffect} from "react";
import {readGameSystem,subscribeGameSystem} from "../../core/preferences/roomGameSystem";
import {useState} from "react";
import {BedDouble,Utensils,Coffee,Plus,Edit3,Trash2,ConciergeBell,Dices,Receipt} from "lucide-react";
import {useI18n} from "../../i18n";
import {ModalDialog} from "../../shared/components/ModalDialog";
import {categories,formulaCourses,formulaAvailable,MAX_ITEMS,createTavernItem,type Tavern,type TavernItem,type TavernCategory} from "./tavernModel";
const categoryIcons={meal:Utensils,drink:Coffee,room:BedDouble,service:ConciergeBell,formula:Receipt};
export function MenuEditor({tavern,category,busy,price,onSave,onRemove}:{tavern:Tavern;category:TavernCategory;busy:boolean;price:(n:number)=>string;onSave:(i:TavernItem)=>Promise<boolean>;onRemove:(id:string)=>Promise<boolean>}){
 const {t,language}=useI18n(),tr=(k:string)=>t("tavern."+k);
 const [draft,setDraft]=useState<TavernItem|null>(null),[confirm,setConfirm]=useState(""),[generationError,setGenerationError]=useState("");
 const [system,setSystem]=useState<"PF2E"|"DND5E"|"GENERIC">("PF2E");
 useEffect(()=>{let active=true;void readGameSystem().then(v=>{if(active)setSystem(v);}).catch(()=>undefined);const off=subscribeGameSystem(v=>{if(active)setSystem(v);});return()=>{active=false;off();};},[]);
 const [unit,setUnit]=useState<keyof typeof COIN_FACTORS>("pa");
 const base=coinCode(tavern.currency);
 const options=coinOptions(system==="DND5E"?"DND5E":"PF2E");
 const selectedUnit=options.includes(unit)?unit:"pa";
 const items=tavern.items.filter(i=>i.category===category),Icon=categoryIcons[category];
 const patch=(p:Partial<TavernItem>)=>setDraft(x=>x?{...x,...p}:x);
 const randomItem=()=>{if(!draft)return;setGenerationError("");try{setDraft({...contextualMenuItem(tavern,draft.category,language,Math.random,draft.id),available:draft.available});}catch(error){setGenerationError(error instanceof Error&&error.message==="generatorUnavailable"?"generatorUnavailable":"generatorExhausted");}};
 const addGenerated=async()=>{setGenerationError("");try{if(!await onSave(contextualMenuItem(tavern,category,language)))setGenerationError("invalid");}catch(error){setGenerationError(error instanceof Error&&error.message==="generatorUnavailable"?"generatorUnavailable":"generatorExhausted");}};
 return <section className="core-ws-surface"><div className="core-ws-line"><strong>{tr("category."+category)}</strong><div className="core-ws-actions"><button type="button" disabled={busy||tavern.items.length>=MAX_ITEMS} onClick={()=>void addGenerated()}><Dices size={14}/>{tr("generateItem")}</button><button type="button" disabled={busy||tavern.items.length>=MAX_ITEMS} onClick={()=>setDraft(createTavernItem(tr("newItem"),category))}><Plus size={14}/>{tr("addItem")}</button></div></div>
 {generationError&&!draft?<p role="alert" className="core-ws-error">{tr(generationError)}</p>:null}
 {items.length?items.map(item=><div className="tavern-item" key={item.id}><span className="tavern-item-icon"><Icon size={20}/></span><div className="tavern-item-copy"><strong>{item.name}</strong><p>{item.description}</p>{item.formula?formulaCourses.map(course=><p key={course}>{tr("course."+course)} : {item.formula?.[course]}</p>):null}<small>{price(item.price)} · {tr(formulaAvailable(item,tavern.items)?"available":"unavailable")}{item.category==="room"?" · "+tr("roomCapacity")+": "+(item.roomCapacity??1):""}</small></div><button type="button" disabled={busy} aria-label={tr("edit")+" "+item.name} title={tr("edit")} onClick={()=>setDraft({...item})}><Edit3 size={15}/></button><button type="button" disabled={busy} aria-label={tr("delete")+" "+item.name} title={tr("delete")} onClick={()=>setConfirm(item.id)}><Trash2 size={15}/></button></div>):<p>{tr("noItems")}</p>}
 {draft?<ModalDialog label={tr("edit")} onClose={()=>{if(!busy)setDraft(null);}}><form className="tavern-edit-form" onSubmit={e=>{e.preventDefault();void onSave(draft).then(ok=>{if(ok)setDraft(null);});}}><div className="tgm-dialog__body tavern-form">
  {generationError?<p role="alert" className="core-ws-error">{tr(generationError)}</p>:null}<button type="button" onClick={randomItem}><Dices size={14}/>{tr("generateCompleteItem")}</button><label>{tr("name")}<input data-dialog-initial-focus required maxLength={100} value={draft.name} onChange={e=>patch({name:e.target.value})}/></label>
  <label>{tr("itemDescription")}<textarea rows={3} maxLength={500} value={draft.description} onChange={e=>patch({description:e.target.value})}/></label>
 <label>{tr(draft.category==="room"?"nightPrice":"price")}
 <div className="tavern-price-input"><input aria-label={tr("price")} type="number" min={0} step="any" required value={Number.isFinite(draft.price)?Number((base?draft.price*COIN_FACTORS[base]/100/COIN_FACTORS[selectedUnit]:draft.price/100).toFixed(6)):""} onChange={e=>{const n=Number(e.target.value),p=base?toCopper(n,selectedUnit)*100/COIN_FACTORS[base]:n*100;patch({price:e.target.value===""||!Number.isFinite(p)?NaN:Math.round(p)});}}/>{base?<select aria-label={tr("currency")} value={selectedUnit} onChange={e=>setUnit(e.target.value as keyof typeof COIN_FACTORS)}>{options.map(code=><option key={code} value={code}>{coinLabel(code,language)}</option>)}</select>:<span>{tavern.currency}</span>}</div>
 </label>{Number.isFinite(draft.price)?<p>{price(draft.price)}</p>:null}
 
  <label>{tr("tab.menu")}<select value={draft.category} onChange={e=>{const category=e.target.value as TavernCategory;patch({category,generatorId:undefined,formulaRefs:undefined,mealCourse:category==="meal"?draft.mealCourse:undefined,formula:category==="formula"?draft.formula??{starter:"",main:"",dessert:"",beverage:""}:undefined});}}>{categories.map(c=><option key={c} value={c}>{tr("category."+c)}</option>)}</select></label>
  {draft.category==="meal"?<label>{tr("mealCourse")}<select value={draft.mealCourse??""} onChange={e=>patch({mealCourse:(e.target.value||undefined) as TavernItem["mealCourse"]})}><option value="">{tr("courseUnspecified")}</option>{(["starter","main","dessert"] as const).map(course=><option key={course} value={course}>{tr("course."+course)}</option>)}</select></label>:null}
  {draft.category==="formula"?formulaCourses.map(course=><label key={course}>{tr("course."+course)}<input required maxLength={120} value={draft.formula?.[course]??""} onChange={e=>patch({formulaRefs:{...draft.formulaRefs,[course]:undefined},formula:{...(draft.formula??{starter:"",main:"",dessert:"",beverage:""}),[course]:e.target.value}})}/></label>):null}
  {draft.category==="room"?<label>{tr("roomCapacity")}<input type="number" min={1} max={99} step={1} required value={draft.roomCapacity===undefined?1:Number.isFinite(draft.roomCapacity)?draft.roomCapacity:""} onChange={e=>patch({roomCapacity:e.target.value===""?NaN:Number(e.target.value)})}/></label>:null}
  {draft.category==="room"?<label>{tr("mealsIncluded")}<input type="number" min={0} max={10} step={1} required value={draft.mealsIncluded===undefined?0:Number.isFinite(draft.mealsIncluded)?draft.mealsIncluded:""} onChange={e=>patch({mealsIncluded:e.target.value===""?NaN:Number(e.target.value)})}/></label>:null}
  <label className="tavern-check"><input type="checkbox" checked={draft.available} onChange={e=>patch({available:e.target.checked})}/>{tr("available")}</label>
 </div><footer className="tgm-dialog__footer"><button type="button" disabled={busy} onClick={()=>setDraft(null)}>{tr("cancel")}</button><button type="submit" disabled={busy||!draft.name.trim()||!Number.isSafeInteger(draft.price)||draft.category==="formula"&&formulaCourses.some(c=>!draft.formula?.[c].trim())}>{tr("save")}</button></footer></form></ModalDialog>:null}
 {confirm?<ModalDialog label={tr("delete")} onClose={()=>{if(!busy)setConfirm("");}}><div className="tgm-dialog__body"><p>{tr("confirmItem")}</p></div><footer className="tgm-dialog__footer"><button type="button" disabled={busy} onClick={()=>setConfirm("")}>{tr("cancel")}</button><button type="button" disabled={busy} onClick={()=>void onRemove(confirm).then(ok=>{if(ok)setConfirm("");})}>{tr("delete")}</button></footer></ModalDialog>:null}
 </section>;
}
