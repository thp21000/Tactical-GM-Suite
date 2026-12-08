import {useState} from "react";
import {BedDouble,Utensils,Coffee,Plus,Edit3,Trash2,ConciergeBell} from "lucide-react";
import {useI18n} from "../../i18n";
import {ModalDialog} from "../../shared/components/ModalDialog";
import {categories,MAX_ITEMS,createTavernItem,type Tavern,type TavernItem,type TavernCategory} from "./tavernModel";
const categoryIcons={meal:Utensils,drink:Coffee,room:BedDouble,service:ConciergeBell};
export function MenuEditor({tavern,category,busy,price,onSave,onRemove}:{tavern:Tavern;category:TavernCategory;busy:boolean;price:(n:number)=>string;onSave:(i:TavernItem)=>Promise<boolean>;onRemove:(id:string)=>Promise<boolean>}){
 const {t}=useI18n(),tr=(k:string)=>t("tavern."+k);
 const [draft,setDraft]=useState<TavernItem|null>(null),[confirm,setConfirm]=useState("");
 const items=tavern.items.filter(i=>i.category===category),Icon=categoryIcons[category];
 const patch=(p:Partial<TavernItem>)=>setDraft(x=>x?{...x,...p}:x);
 return <section className="core-ws-surface"><div className="core-ws-line"><strong>{tr("category."+category)}</strong><button type="button" disabled={busy||tavern.items.length>=MAX_ITEMS} onClick={()=>setDraft(createTavernItem(tr("newItem"),category))}><Plus size={14}/>{tr("addItem")}</button></div>
 {items.length?items.map(item=><div className="tavern-item" key={item.id}><span className="tavern-item-icon"><Icon size={20}/></span><div className="tavern-item-copy"><strong>{item.name}</strong><p>{item.description}</p><small>{price(item.price)} · {tr(item.available?"available":"unavailable")}{item.category==="room"?" · "+tr("roomCapacity")+": "+(item.roomCapacity??1):""}</small></div><button type="button" disabled={busy} aria-label={tr("edit")+" "+item.name} title={tr("edit")} onClick={()=>setDraft({...item})}><Edit3 size={15}/></button><button type="button" disabled={busy} aria-label={tr("delete")+" "+item.name} title={tr("delete")} onClick={()=>setConfirm(item.id)}><Trash2 size={15}/></button></div>):<p>{tr("noItems")}</p>}
 {draft?<ModalDialog label={tr("edit")} onClose={()=>{if(!busy)setDraft(null);}}><form className="tavern-edit-form" onSubmit={e=>{e.preventDefault();void onSave(draft).then(ok=>{if(ok)setDraft(null);});}}><div className="tgm-dialog__body tavern-form">
  <label>{tr("name")}<input data-dialog-initial-focus required maxLength={100} value={draft.name} onChange={e=>patch({name:e.target.value})}/></label>
  <label>{tr("itemDescription")}<textarea rows={3} maxLength={500} value={draft.description} onChange={e=>patch({description:e.target.value})}/></label>
  <label>{tr(draft.category==="room"?"nightPrice":"price")} ({tavern.currency})<input type="number" min={0} max={1000000} step=".01" required value={Number.isFinite(draft.price)?draft.price/100:""} onChange={e=>patch({price:e.target.value===""?NaN:Math.round(Number(e.target.value)*100)})}/></label>
  <label>{tr("tab.menu")}<select value={draft.category} onChange={e=>patch({category:e.target.value as TavernCategory})}>{categories.map(c=><option key={c} value={c}>{tr("category."+c)}</option>)}</select></label>
  {draft.category==="room"?<label>{tr("roomCapacity")}<input type="number" min={1} max={99} step={1} required value={draft.roomCapacity===undefined?1:Number.isFinite(draft.roomCapacity)?draft.roomCapacity:""} onChange={e=>patch({roomCapacity:e.target.value===""?NaN:Number(e.target.value)})}/></label>:null}
  {draft.category==="room"?<label>{tr("mealsIncluded")}<input type="number" min={0} max={10} step={1} required value={draft.mealsIncluded===undefined?0:Number.isFinite(draft.mealsIncluded)?draft.mealsIncluded:""} onChange={e=>patch({mealsIncluded:e.target.value===""?NaN:Number(e.target.value)})}/></label>:null}
  <label className="tavern-check"><input type="checkbox" checked={draft.available} onChange={e=>patch({available:e.target.checked})}/>{tr("available")}</label>
 </div><footer className="tgm-dialog__footer"><button type="button" disabled={busy} onClick={()=>setDraft(null)}>{tr("cancel")}</button><button type="submit" disabled={busy||!draft.name.trim()||!Number.isSafeInteger(draft.price)}>{tr("save")}</button></footer></form></ModalDialog>:null}
 {confirm?<ModalDialog label={tr("delete")} onClose={()=>{if(!busy)setConfirm("");}}><div className="tgm-dialog__body"><p>{tr("confirmItem")}</p></div><footer className="tgm-dialog__footer"><button type="button" disabled={busy} onClick={()=>setConfirm("")}>{tr("cancel")}</button><button type="button" disabled={busy} onClick={()=>void onRemove(confirm).then(ok=>{if(ok)setConfirm("");})}>{tr("delete")}</button></footer></ModalDialog>:null}
 </section>;
}
