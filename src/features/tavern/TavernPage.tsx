import {TavernImmersion} from "./TavernImmersion";
import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {Beer,BedDouble,Utensils,Coffee,House,Eye,BookOpen,Plus,Trash2,Save,Receipt,Edit3,ConciergeBell,Users,Music} from "lucide-react";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribePlayerChange} from "../../core/obr/sdkEvents";
import {useI18n} from "../../i18n";
import {SectionTabs} from "../../shared/components/SectionTabs";
import {ModalDialog} from "../../shared/components/ModalDialog";
import {categories,kinds,standings,MAX_ESTABLISHMENTS,MAX_ITEMS,emptyTavernLibrary,createTavern,createTavernItem,sampleTavern,formatTavernPrice,tavernStorageKey,type TavernLibrary,type Tavern,type TavernItem,type TavernCategory} from "./tavernModel";
import {readTaverns,modifyTaverns} from "./tavernStorage";
import {useTavernLive,TavernSharing,TavernOrders,PlayerTavern} from "./TavernLive";
import {TavernPreview} from "./TavernPreview";
import {TavernReservations} from "./TavernReservations";
import {TavernRest} from "./TavernRest";
import {TavernLife} from "./TavernLife";
import "../../shared/styles/coreWorkspace.css";
import "./tavern.css";

const categoryIcons={meal:Utensils,drink:Coffee,room:BedDouble,service:ConciergeBell};
type View="info"|"menu"|"preview"|"orders"|"stays"|"rest"|"life"|"immersion";
export default function TavernPage({obr}:{obr:ObrReadyState}){
 const {t}=useI18n();
 const [scope,setScope]=useState<{roomId:string;gm:boolean}|null>(null);
 useEffect(()=>{
  let alive=true,revision=0;
  setScope(null);
  if(!obr.isAvailable){setScope({roomId:"local-dev",gm:true});return;}
  if(!obr.isReady)return;
  const update=(role:string)=>{if(alive)setScope({roomId:OBR.room.id,gm:role==="GM"});};
  const off=subscribePlayerChange(p=>{revision++;update(p.role);});
  const initial=revision;
  void OBR.player.getRole().then(role=>{if(initial===revision)update(role);}).catch(()=>{if(alive)setScope({roomId:"",gm:false});});
  return()=>{alive=false;off();};
 },[obr.isAvailable,obr.isReady]);
 return <div className="core-ws tavern-ws"><header className="core-ws-heading"><div><h1>{t("tavern.title")}</h1><p>{t("tavern.description")}</p></div><Beer size={23}/></header>
 {!scope?<p role="status">{t("tavern.loading")}</p>:!scope.gm?<PlayerTavern key={scope.roomId} roomId={scope.roomId}/>:<TavernWorkspace key={scope.roomId} roomId={scope.roomId} available={obr.isAvailable}/>}</div>;
}
function TavernWorkspace({roomId,available}:{roomId:string;available:boolean}){
 const {t,language}=useI18n(),tr=(key:string)=>t("tavern."+key);
 const liveSession=useTavernLive(roomId);
 const [lib,setLib]=useState<TavernLibrary>(emptyTavernLibrary),[loaded,setLoaded]=useState(false),[selected,setSelected]=useState(""),[view,setView]=useState<View>("info"),[category,setCategory]=useState<TavernCategory>("meal"),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const live=useRef(true),pending=useRef(false);
 useEffect(()=>{
  live.current=true;
  const refresh=()=>{try{setLib(readTaverns(roomId));setLoaded(true);setError("");}catch{setLoaded(false);setError("invalid");}};
  refresh();
  const onStorage=(e:StorageEvent)=>{if(e.key===null||e.key===tavernStorageKey(roomId))refresh();};
  window.addEventListener("storage",onStorage);
  return()=>{live.current=false;window.removeEventListener("storage",onStorage);};
 },[roomId]);
 const valid=async()=>live.current&&(!available||OBR.isReady&&OBR.room.id===roomId&&await OBR.player.getRole()==="GM"&&OBR.room.id===roomId);
 const change=async(fn:(v:TavernLibrary)=>TavernLibrary)=>{
  if(pending.current||!loaded)return false;
  pending.current=true;setBusy(true);setError("");setNotice("");
  try{const next=await modifyTaverns(roomId,valid,fn);if(live.current){setLib(next);setNotice("saved");}return true;}
  catch(error){if(live.current)setError(error instanceof Error&&["bookingCatalogConflict","lifeCatalogConflict","eventCatalogConflict","gameCatalogConflict"].includes(error.message)?error.message:"error");return false;}
  finally{pending.current=false;if(live.current)setBusy(false);}
 };
 const tavern=lib.establishments.find(x=>x.id===selected)??lib.establishments[0];
 async function add(sample:boolean){
  const next=sample?sampleTavern(t):createTavern(tr("defaultName"),tr("currencyDefault"));
  if(await change(l=>({...l,establishments:[...l.establishments,next]}))){setSelected(next.id);setView("info");}
 }
 const update=(id:string,fn:(x:Tavern)=>Tavern)=>change(l=>{if(!l.establishments.some(x=>x.id===id))throw Error("missing");return {...l,establishments:l.establishments.map(x=>x.id===id?fn(x):x)};});
 const catTabs=categories.map(id=>{const Icon=categoryIcons[id];return {id,label:tr("category."+id),icon:<Icon size={15}/>};});
 const price=(n:number)=>formatTavernPrice(n,tavern?.currency??"",language);
 return <>
  <p className="tavern-local">{tr("local")}</p>
  {error?<p role="alert" className="core-ws-error">{tr(error)}</p>:null}
  {notice?<p role="status">{tr(notice)}</p>:null}
  {loaded?<><section className="core-ws-surface">
   {tavern?<label>{tr("select")}<select value={tavern.id} disabled={busy} onChange={e=>setSelected(e.target.value)}>{lib.establishments.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>:<p>{tr("empty")}</p>}
   <div className="core-ws-actions"><button type="button" disabled={busy||lib.establishments.length>=MAX_ESTABLISHMENTS} onClick={()=>void add(false)}><Plus size={14}/>{tr("new")}</button><button type="button" disabled={busy||lib.establishments.length>=MAX_ESTABLISHMENTS} onClick={()=>void add(true)}><Beer size={14}/>{tr("example")}</button></div>
  </section>
  {available?<TavernSharing roomId={roomId} tavern={tavern} active={liveSession.host}/>:null}
  {tavern||available?<><SectionTabs<View> className="tavern-main-tabs" label={tr("title")} value={view} onChange={setView} items={[{id:"info",label:tr("tab.info"),icon:<House size={16}/>},{id:"menu",label:tr("tab.menu"),icon:<BookOpen size={16}/>},{id:"preview",label:tr("tab.preview"),icon:<Eye size={16}/>},{id:"stays",label:tr("stays"),icon:<BedDouble size={16}/>},{id:"rest",label:tr("rest"),icon:<BedDouble size={16}/> },{id:"orders",label:tr("orders"),icon:<Receipt size={16}/>},{id:"life",label:tr("life"),icon:<Users size={16}/> },{id:"immersion",label:tr("immersion"),icon:<Music size={16}/> } ]}/>
   {view==="info"&&tavern?<TavernEditor key={tavern.id+JSON.stringify({...tavern,items:undefined})} tavern={tavern} busy={busy} onSave={draft=>update(tavern.id,current=>({...draft,items:current.items}))} onRemove={()=>change(l=>({...l,establishments:l.establishments.filter(x=>x.id!==tavern.id)}))}/>:null}
   {(view==="menu"||view==="preview")&&tavern?<SectionTabs<TavernCategory> label={tr("tab.menu")} value={category} items={catTabs} onChange={setCategory}/>:null}
   {view==="menu"&&tavern?<MenuEditor key={tavern.id+category} tavern={tavern} category={category} busy={busy} price={price} onSave={item=>update(tavern.id,x=>({...x,items:x.items.some(i=>i.id===item.id)?x.items.map(i=>i.id===item.id?item:i):[...x.items,item]}))} onRemove={id=>update(tavern.id,x=>({...x,items:x.items.filter(i=>i.id!==id)}))}/>:null}
   {view==="preview"&&tavern?<TavernPreview key={tavern.id} tavern={tavern} category={category} price={price}/>:null}
   {view==="stays"&&tavern?<TavernReservations key={tavern.id} roomId={roomId} available={available} tavern={tavern}/>:null}
   {view==="rest"?<TavernRest roomId={roomId} available={available}/>:null}
   {view==="life"&&tavern?<TavernLife key={tavern.id} roomId={roomId} available={available} tavern={tavern}/>:null}
   {view==="immersion"&&tavern?<TavernImmersion key={tavern.id+JSON.stringify([tavern.appearance,tavern.ambience])} roomId={roomId} available={available} tavern={tavern} busy={busy} onSave={(appearance,ambience)=>update(tavern.id,current=>({...current,appearance,ambience}))}/>:null}
   {view==="orders"?<TavernOrders roomId={roomId} orders={liveSession.orders} invalid={liveSession.ordersInvalid} available={available}/>:null}
  </>:null}</>:null}
 </>;
}
function TavernEditor({tavern,busy,onSave,onRemove}:{tavern:Tavern;busy:boolean;onSave:(t:Tavern)=>Promise<boolean>;onRemove:()=>Promise<boolean>}){
 const {t}=useI18n(),tr=(k:string)=>t("tavern."+k);
 const [draft,setDraft]=useState(tavern),[confirm,setConfirm]=useState(false);
 const patch=(p:Partial<Tavern>)=>setDraft(x=>({...x,...p}));
 return <form className="core-ws-surface" onSubmit={e=>{e.preventDefault();void onSave(draft);}}>
  <label>{tr("name")}<input required maxLength={100} value={draft.name} onChange={e=>patch({name:e.target.value})}/></label>
  <label>{tr("subtitle")}<input maxLength={160} value={draft.subtitle} onChange={e=>patch({subtitle:e.target.value})}/></label>
  <label>{tr("owner")}<input maxLength={100} value={draft.owner} onChange={e=>patch({owner:e.target.value})}/></label>
  <div className="tavern-fields"><label>{tr("kind")}<select value={draft.kind} onChange={e=>patch({kind:e.target.value as Tavern["kind"]})}>{kinds.map(k=><option key={k} value={k}>{tr("kind."+k)}</option>)}</select></label>
  <label>{tr("standing")}<select value={draft.standing} onChange={e=>patch({standing:e.target.value as Tavern["standing"]})}>{standings.map(k=><option key={k} value={k}>{tr("standing."+k)}</option>)}</select></label></div>
  <label>{tr("currency")}<input required maxLength={12} value={draft.currency} onChange={e=>patch({currency:e.target.value})}/></label>
  <label>{tr("notes")}<textarea rows={3} maxLength={1000} value={draft.description} onChange={e=>patch({description:e.target.value})}/></label>
  <div className="core-ws-actions"><button type="submit" disabled={busy||!draft.name.trim()||!draft.currency.trim()||JSON.stringify(draft)===JSON.stringify(tavern)}><Save size={14}/>{tr("save")}</button><button type="button" className="core-ws-danger" disabled={busy} onClick={()=>setConfirm(true)}><Trash2 size={14}/>{tr("delete")}</button></div>
  {confirm?<ModalDialog label={tr("delete")} onClose={()=>{if(!busy)setConfirm(false);}}><div className="tgm-dialog__body"><p>{tr("confirmDelete")}</p></div><footer className="tgm-dialog__footer"><button type="button" disabled={busy} onClick={()=>setConfirm(false)}>{tr("cancel")}</button><button type="button" disabled={busy} onClick={()=>void onRemove().then(ok=>{if(ok)setConfirm(false);})}>{tr("delete")}</button></footer></ModalDialog>:null}
 </form>;
}
function MenuEditor({tavern,category,busy,price,onSave,onRemove}:{tavern:Tavern;category:TavernCategory;busy:boolean;price:(n:number)=>string;onSave:(i:TavernItem)=>Promise<boolean>;onRemove:(id:string)=>Promise<boolean>}){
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
