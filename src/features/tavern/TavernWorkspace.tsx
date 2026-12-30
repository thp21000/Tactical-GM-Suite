import {DisclosureChevron} from "../../shared/components/DisclosureFrame";
import {createTavernTemplate,instantiateTavernTemplate,MAX_TEMPLATE_BYTES} from "./tavernTemplate";
import {tavernActiveKey} from "./tavernDialogueModel";
import {lazy,Suspense,useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {Beer,BedDouble,Plus,Receipt,Edit3,Users,Music,ArrowLeft,Play,Square,Download,Upload,LayoutDashboard,Utensils,ScrollText,Dices,Copy,Search} from "lucide-react";
import {useI18n} from "../../i18n";
import {SectionTabs} from "../../shared/components/SectionTabs";
import {defaultAppearance,themesForEra,tavernThemes,type TavernTheme} from "./tavernMediaModel";
import {readLifeRegister} from "./tavernLifeStorage";
import {emptyLife,emptyLifeRegister,lifeStorageKey,type LifeRegister} from "./tavernLifeModel";
import {eras,kinds,standings,categories,tavernEra,MAX_ESTABLISHMENTS,emptyTavernLibrary,formatTavernPrice,tavernStorageKey,type TavernLibrary,type Tavern,type TavernCategory,type TavernItem,type TavernEra} from "./tavernModel";
import {readTaverns,modifyTaverns,saveTavernDraft,deleteTavern,changeActiveTavern} from "./tavernStorage";
import {useTavernLive,TavernSharing} from "./TavernLive";
import {TavernPreview} from "./TavernPreview";
import {matchesTavernSearch,updateCatalogueItem} from "./tavernDashboardModel";
import {ModalDialog} from "../../shared/components/ModalDialog";
import {LIFE_EVENT} from "./tavernLifeStorage";
import {CATALOG_STOCK_EVENT} from "./tavernLiveStorage";
import "../../shared/styles/coreWorkspace.css";
import "./tavern.css";

const TavernWizard=lazy(()=>import("./TavernWizard").then(m=>({default:m.TavernWizard})));
const TavernImmersion=lazy(()=>import("./TavernImmersion").then(m=>({default:m.TavernImmersion})));
const TavernReservations=lazy(()=>import("./TavernReservations").then(m=>({default:m.TavernReservations})));
const TavernRest=lazy(()=>import("./TavernRest").then(m=>({default:m.TavernRest})));
const TavernLife=lazy(()=>import("./TavernLife").then(m=>({default:m.TavernLife})));
const TavernOrders=lazy(()=>import("./TavernOrders").then(m=>({default:m.TavernOrders})));
const Dashboard=lazy(()=>import("./TavernDashboard").then(m=>({default:m.TavernDashboard})));
const MenuEditor=lazy(()=>import("./TavernMenuEditor").then(m=>({default:m.MenuEditor})));
type View="overview"|"menu"|"people"|"intrigue"|"orders"|"stays"|"activities"|"immersion";
export default function TavernWorkspace({roomId,available}:{roomId:string;available:boolean}){
 const {t,language}=useI18n(),tr=(key:string)=>t("tavern."+key);
 const liveSession=useTavernLive(roomId);
 const activeKey=tavernActiveKey(roomId);
 const [lib,setLib]=useState<TavernLibrary>(emptyTavernLibrary),[life,setLife]=useState<LifeRegister>(emptyLifeRegister),[loaded,setLoaded]=useState(false),[selected,setSelected]=useState(""),[active,setActive]=useState(()=>{try{return localStorage.getItem(activeKey)??"";}catch{return "";}}),[mode,setMode]=useState<"library"|"wizard"|"active">(()=>{try{return localStorage.getItem(activeKey)?"active":"library";}catch{return "library";}}),[editing,setEditing]=useState<Tavern|undefined>(),[view,setView]=useState<View>("overview"),[category,setCategory]=useState<TavernCategory>("meal"),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [kind,setKind]=useState<"all"|Tavern["kind"]>("all"),[standing,setStanding]=useState<"all"|Tavern["standing"]>("all"),[style,setStyle]=useState<"all"|TavernTheme>("all");
 const [search,setSearch]=useState(""),[era,setEra]=useState<"all"|TavernEra>("all"),[sort,setSort]=useState<"name"|"kind">("name"),[menuMode,setMenuMode]=useState<"edit"|"preview">("edit"),[stayMode,setStayMode]=useState<"stays"|"rest">("stays"),[duplicate,setDuplicate]=useState<Tavern|null>(null);
 const live=useRef(true),pending=useRef(false),importInput=useRef<HTMLInputElement>(null);
 useEffect(()=>{
  live.current=true;
  const refresh=()=>{try{setLib(readTaverns(roomId));setLife(readLifeRegister(roomId));setActive(localStorage.getItem(activeKey)??"");setLoaded(true);setError("");}catch{setLoaded(false);setError("invalid");}};
  refresh();const onStorage=(e:StorageEvent)=>{if(e.key===null||e.key===tavernStorageKey(roomId)||e.key===lifeStorageKey(roomId)||e.key===activeKey)refresh();};window.addEventListener("storage",onStorage);window.addEventListener(LIFE_EVENT,refresh);window.addEventListener(CATALOG_STOCK_EVENT,refresh);
  return()=>{live.current=false;window.removeEventListener("storage",onStorage);window.removeEventListener(LIFE_EVENT,refresh);window.removeEventListener(CATALOG_STOCK_EVENT,refresh);};
 },[roomId]);
 const valid=async()=>live.current&&(!available||OBR.isReady&&OBR.room.id===roomId&&await OBR.player.getRole()==="GM"&&OBR.room.id===roomId)&&live.current;
 const perform=async(fn:()=>Promise<TavernLibrary>)=>{
  if(pending.current||!loaded)return false;pending.current=true;setBusy(true);setError("");
  try{const next=await fn();if(live.current){setLib(next);setLife(readLifeRegister(roomId));}return true;}
  catch(e){if(live.current)setError(e instanceof Error&&["wizardConflict","bookingCatalogConflict","lifeCatalogConflict","eventCatalogConflict","gameCatalogConflict"].includes(e.message)?e.message:"error");return false;}
  finally{pending.current=false;if(live.current)setBusy(false);}
 };
 const tavern=lib.establishments.find(x=>x.id===active);
 const filtered=lib.establishments.filter(x=>(era==="all"||tavernEra(x.kind)===era)&&(kind==="all"||x.kind===kind)&&(standing==="all"||x.standing===standing)&&(style==="all"||(x.appearance?.theme??"rustic")===style)&&matchesTavernSearch(search,[x.name,x.subtitle,x.owner,x.description,tr("kind."+x.kind),tr("theme."+(x.appearance?.theme??"rustic"))])).sort((a,b)=>(sort==="kind"?tr("kind."+a.kind).localeCompare(tr("kind."+b.kind),language):0)||a.name.localeCompare(b.name,language));
 const startEdit=(value?:Tavern)=>{setEditing(value);setError("");setMode("wizard");};
 const activate=async(id:string)=>{
  let shareFailed=false;
  const ok=await perform(async()=>{shareFailed=await changeActiveTavern(roomId,id,valid,available);return readTaverns(roomId);});
  if(!ok||!live.current)return;
  setActive(id);setSelected(id);setCategory("meal");setView("overview");setMenuMode("edit");setStayMode("stays");setMode(id?"active":"library");
  if(shareFailed)setError("closeShareWarning");
 };
 const exportPlace=async(id:string)=>{try{if(!await valid())throw Error("scope");const place=readTaverns(roomId).establishments.find(t=>t.id===id);if(!place)throw Error("scope");const data=createTavernTemplate(place,readLifeRegister(roomId).establishments.find(e=>e.tavernId===id));const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="tavern-"+id+".json";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch{if(live.current)setError("templateError");}};
 const importPlace=async(file:File)=>{try{if(file.size>MAX_TEMPLATE_BYTES)throw Error("invalid");const data=instantiateTavernTemplate(JSON.parse(await file.text()));if(!await valid())return;const ok=await perform(()=>saveTavernDraft(roomId,valid,data.tavern,data.life.people,data.life.rumors));if(ok)setSelected(data.tavern.id);}catch{if(live.current)setError("templateError");}};
 const duplicatePlace=async(place:Tavern)=>{const ok=await perform(async()=>{const current=readTaverns(roomId).establishments.find(t=>t.id===place.id);if(!current)throw Error("wizardConflict");const data=instantiateTavernTemplate(createTavernTemplate(current,readLifeRegister(roomId).establishments.find(e=>e.tavernId===place.id)));data.tavern.name=(current.name.slice(0,75)+" "+tr("copySuffix")).slice(0,100);const next=await saveTavernDraft(roomId,valid,data.tavern,data.life.people,data.life.rumors);if(live.current)setSelected(data.tavern.id);return next;});if(ok)setDuplicate(null);};
 const updateItem=(id:string,item:TavernItem|undefined,expected:TavernItem|undefined)=>perform(()=>modifyTaverns(roomId,valid,lib=>{if(!tavern||localStorage.getItem(activeKey)!==tavern.id)throw Error("wizardConflict");return updateCatalogueItem(lib,tavern.id,id,item,expected);}));
 const placeOrders=liveSession.orders.filter(o=>tavern&&(o.tavernId?o.tavernId===tavern.id:o.tavernName===tavern.name));
 const price=(n:number)=>formatTavernPrice(n,tavern?.currency??"",language);
 return <Suspense fallback={<p role="status">{tr("loading")}</p>}>
 {error?<p role="alert" className="core-ws-error">{tr(error)}</p>:null}
 {loaded&&mode==="wizard"?<TavernWizard key={editing?.id??"new"} roomId={roomId} available={available} initial={editing} initialLife={editing?life.establishments.find(e=>e.tavernId===editing.id)??emptyLife(editing.id):undefined} busy={busy} onCancel={()=>{setMode(editing?.id===active?"active":"library");setError("");}} onSave={async(draft,entry,base)=>{const ok=await perform(()=>saveTavernDraft(roomId,valid,draft,entry.people,entry.rumors,base));if(ok){setSelected(draft.id);setMode(draft.id===active?"active":"library");}return ok;}} onDelete={editing?async()=>{const ok=await perform(async()=>{const result=await deleteTavern(roomId,valid,editing.id,available);if(result.shareFailed&&live.current)setError("deleteShareWarning");return result.library;});if(ok){if(active===editing.id)setActive("");if(selected===editing.id)setSelected("");setEditing(undefined);setMode("library");}return ok;}:undefined}/>:null}
 {loaded&&(mode==="library"||mode==="active"&&!tavern)?<section className="core-ws-surface"><div className="core-ws-line"><h2>{tr("library")}</h2><input ref={importInput} type="file" accept=".json,application/json" hidden onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void importPlace(file);}}/><button type="button" disabled={busy||lib.establishments.length>=MAX_ESTABLISHMENTS} onClick={()=>importInput.current?.click()}><Upload size={14}/>{tr("templateImport")}</button><button type="button" disabled={busy||lib.establishments.length>=MAX_ESTABLISHMENTS} onClick={()=>startEdit()}><Plus size={14}/>{tr("new")}</button></div>
 <p>{tr("templateHint")}</p><label><Search size={14}/> {tr("searchPlaces")}<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="tavern-library-filters"><label>{tr("era")}<select value={era} onChange={e=>{setEra(e.target.value as typeof era);setKind("all");setStyle("all");}}><option value="all">{tr("filterAll")}</option>{eras.map(k=><option key={k} value={k}>{tr("era."+k)}</option>)}</select></label><label>{tr("sortPlaces")}<select value={sort} onChange={e=>setSort(e.target.value as typeof sort)}><option value="name">{tr("name")}</option><option value="kind">{tr("kind")}</option></select></label><label>{tr("kind")}<select value={kind} onChange={e=>setKind(e.target.value as typeof kind)}><option value="all">{tr("filterAll")}</option>{kinds.filter(k=>era==="all"||tavernEra(k)===era).map(k=><option key={k} value={k}>{tr("kind."+k)}</option>)}</select></label><label>{tr("standing")}<select value={standing} onChange={e=>setStanding(e.target.value as typeof standing)}><option value="all">{tr("filterAll")}</option>{standings.map(k=><option key={k} value={k}>{tr("standing."+k)}</option>)}</select></label><label>{tr("visualStyle")}<select value={style} onChange={e=>setStyle(e.target.value as typeof style)}><option value="all">{tr("filterAll")}</option>{eras.filter(e=>era==="all"||e===era).map(era=><optgroup key={era} label={tr("era."+era)}>{themesForEra(era).map(k=><option key={k} value={k}>{tr("theme."+k)}</option>)}</optgroup>)}<optgroup label={tr("legacyThemes")}>{tavernThemes.filter(k=>!eras.some(era=>themesForEra(era).includes(k))).map(k=><option key={k} value={k}>{tr("theme."+k)}</option>)}</optgroup></select></label></div>
 <p>{filtered.length} / {lib.establishments.length}</p>{filtered.length?filtered.map(x=>{const a=x.appearance??defaultAppearance(),entry=life.establishments.find(e=>e.tavernId===x.id);return <article key={x.id} className="tavern-life-card tavern-library-card"><button type="button" className="tavern-library-summary" aria-expanded={selected===x.id} onClick={()=>setSelected(selected===x.id?"":x.id)}>{a.imageUrl?<img src={a.imageUrl} alt="" referrerPolicy="no-referrer" loading="lazy" decoding="async"/>:<Beer size={25}/>}<span><strong>{x.name}</strong><small>{tr("kind."+x.kind)} · {tr("standing."+x.standing)} · {tr("theme."+a.theme)}</small>{x.subtitle?<small>{x.subtitle}</small>:null}{active===x.id?<small>{tr("activePlace")}</small>:null}</span><DisclosureChevron/></button>
 {selected===x.id?<div className="tavern-library-details"><strong>{tr("selectedPlace")}</strong>{x.owner?<p>{tr("owner")} : {x.owner}</p>:null}{x.description?<p>{x.description}</p>:null}<p>{t("tavern.wizardNpcCount",{count:entry?.people.length??0})} · {t("tavern.wizardCount",{count:x.items.length})}</p>{entry?.people.length?<p>{tr("people")} : {entry.people.map(p=>p.name).join(", ")}</p>:null}</div>:null}
 <div className="core-ws-actions"><button type="button" disabled={busy} onClick={()=>void exportPlace(x.id)}><Download size={14}/>{tr("templateExport")}</button><button type="button" disabled={busy||lib.establishments.length>=MAX_ESTABLISHMENTS} onClick={()=>setDuplicate(x)}><Copy size={14}/>{tr("duplicatePlace")}</button><button type="button" disabled={busy} onClick={()=>startEdit(x)}><Edit3 size={14}/>{tr("edit")}</button><button type="button" disabled={busy} onClick={()=>void activate(x.id)}><Play size={14}/>{tr(active===x.id?"openDashboard":"activate")}</button></div></article>;}):<p>{tr(lib.establishments.length?"noFiltered":"empty")}</p>}
 </section>:null}
 {loaded&&mode==="active"&&tavern?<><section className="core-ws-surface"><div className="core-ws-line"><strong>{tavern.name}</strong><small>{tr("activePlace")}</small></div><p>{tr("dialogueReadyHint")}</p><div className="core-ws-actions"><button type="button" onClick={()=>setMode("library")}><ArrowLeft size={14}/>{tr("backLibrary")}</button><button type="button" disabled={busy} onClick={()=>startEdit(tavern)}><Edit3 size={14}/>{tr("editPlaceSettings")}</button><button type="button" disabled={busy} onClick={()=>void activate("")}><Square size={14}/>{tr("deactivate")}</button></div></section>
 <SectionTabs<View> className="tavern-active-tabs" label={tr("title")} value={view} onChange={setView} items={[{id:"overview",label:tr("dashboard"),icon:<LayoutDashboard size={16}/>},{id:"menu",label:tr("tab.menu"),icon:<Utensils size={16}/>},{id:"people",label:tr("people"),icon:<Users size={16}/>},{id:"intrigue",label:tr("intrigue"),icon:<ScrollText size={16}/>},{id:"orders",label:tr("orders"),icon:<Receipt size={16}/>},{id:"stays",label:tr("stays"),icon:<BedDouble size={16}/>},{id:"activities",label:tr("activities"),icon:<Dices size={16}/>},{id:"immersion",label:tr("immersion"),icon:<Music size={16}/>}]}/>
 {view==="overview"?<Dashboard key={tavern.id} roomId={roomId} tavern={tavern} entry={life.establishments.find(e=>e.tavernId===tavern.id)??emptyLife(tavern.id)} orders={placeOrders} ordersInvalid={liveSession.ordersInvalid} published={liveSession.host?.tavern.id===tavern.id} onNavigate={setView}/>:null}
 {view==="menu"?<>{available?<TavernSharing roomId={roomId} tavern={tavern} active={liveSession.host}/>:null}<SectionTabs<"edit"|"preview"> label={tr("tab.menu")} value={menuMode} onChange={setMenuMode} items={[{id:"edit",label:tr("edit")},{id:"preview",label:tr("tab.preview")}]}/>{menuMode==="edit"?<><SectionTabs<TavernCategory> label={tr("tab.menu")} value={category} onChange={setCategory} items={categories.map(id=>({id,label:tr("category."+id)}))}/><MenuEditor key={tavern.id+category} tavern={tavern} category={category} busy={busy} price={price} onSave={(item,expected)=>updateItem(item.id,item,expected)} onRemove={(id,expected)=>updateItem(id,undefined,expected)}/></>:<TavernPreview key={tavern.id} tavern={tavern} category={category} onCategoryChange={setCategory} price={price}/>}</>:null}
 {view==="stays"?<><SectionTabs<"stays"|"rest"> label={tr("stays")} value={stayMode} onChange={setStayMode} items={[{id:"stays",label:tr("bookingList")},{id:"rest",label:tr("rest")}]}/>{stayMode==="stays"?<TavernReservations key={tavern.id} roomId={roomId} available={available} tavern={tavern} orders={placeOrders}/>:<TavernRest roomId={roomId} available={available}/>}</>:null}
 {view==="people"||view==="intrigue"||view==="activities"?<TavernLife key={tavern.id+view} roomId={roomId} available={available} tavern={tavern} section={view}/>:null}
 {view==="immersion"?<TavernImmersion key={tavern.id} roomId={roomId} available={available} tavern={tavern} busy={busy} onSave={(appearance,ambience)=>perform(()=>modifyTaverns(roomId,valid,l=>({...l,establishments:l.establishments.map(x=>x.id===tavern.id?{...x,appearance,ambience}:x)})))}/>:null}
 {view==="orders"?<TavernOrders roomId={roomId} orders={placeOrders} invalid={liveSession.ordersInvalid} available={available}/>:null}</>:null}
 {duplicate?<ModalDialog label={tr("duplicatePlace")} onClose={()=>{if(!busy)setDuplicate(null);}}><div className="tgm-dialog__body"><p>{tr("duplicateHint")}</p><strong>{duplicate.name}</strong></div><footer className="tgm-dialog__footer"><button type="button" disabled={busy} onClick={()=>setDuplicate(null)}>{tr("cancel")}</button><button type="button" disabled={busy} onClick={()=>void duplicatePlace(duplicate)}>{tr("duplicatePlace")}</button></footer></ModalDialog>:null}
 </Suspense>;
}
