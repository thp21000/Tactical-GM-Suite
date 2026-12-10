import {createTavernTemplate,instantiateTavernTemplate,MAX_TEMPLATE_BYTES} from "./tavernTemplate";
import {tavernActiveKey} from "./tavernDialogueModel";
import {TavernImmersion} from "./TavernImmersion";
import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {Beer,BedDouble,Eye,Plus,Receipt,Edit3,Users,Music,ArrowLeft,Play,Square,Download,Upload} from "lucide-react";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribePlayerChange} from "../../core/obr/sdkEvents";
import {useI18n} from "../../i18n";
import {SectionTabs} from "../../shared/components/SectionTabs";
import {TavernWizard} from "./TavernWizard";
import {defaultAppearance,themesForEra,tavernThemes,type TavernTheme} from "./tavernMediaModel";
import {readLifeRegister} from "./tavernLifeStorage";
import {emptyLife,emptyLifeRegister,lifeStorageKey,type LifeRegister} from "./tavernLifeModel";
import {eras,kinds,standings,MAX_ESTABLISHMENTS,emptyTavernLibrary,formatTavernPrice,tavernStorageKey,type TavernLibrary,type Tavern,type TavernCategory} from "./tavernModel";
import {readTaverns,modifyTaverns,saveTavernDraft,deleteTavern,changeActiveTavern} from "./tavernStorage";
import {useTavernLive,TavernSharing,TavernOrders,PlayerTavern} from "./TavernLive";
import {TavernPreview} from "./TavernPreview";
import {TavernReservations} from "./TavernReservations";
import {TavernRest} from "./TavernRest";
import {TavernLife} from "./TavernLife";
import "../../shared/styles/coreWorkspace.css";
import "./tavern.css";

type View="preview"|"orders"|"stays"|"rest"|"life"|"immersion";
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
 const activeKey=tavernActiveKey(roomId);
 const [lib,setLib]=useState<TavernLibrary>(emptyTavernLibrary),[life,setLife]=useState<LifeRegister>(emptyLifeRegister),[loaded,setLoaded]=useState(false),[selected,setSelected]=useState(""),[active,setActive]=useState(()=>{try{return localStorage.getItem(activeKey)??"";}catch{return "";}}),[mode,setMode]=useState<"library"|"wizard"|"active">("library"),[editing,setEditing]=useState<Tavern|undefined>(),[view,setView]=useState<View>("preview"),[category,setCategory]=useState<TavernCategory>("meal"),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [kind,setKind]=useState<"all"|Tavern["kind"]>("all"),[standing,setStanding]=useState<"all"|Tavern["standing"]>("all"),[style,setStyle]=useState<"all"|TavernTheme>("all");
 const live=useRef(true),pending=useRef(false),importInput=useRef<HTMLInputElement>(null);
 useEffect(()=>{
  live.current=true;
  const refresh=()=>{try{setLib(readTaverns(roomId));setLife(readLifeRegister(roomId));setActive(localStorage.getItem(activeKey)??"");setLoaded(true);setError("");}catch{setLoaded(false);setError("invalid");}};
  refresh();const onStorage=(e:StorageEvent)=>{if(e.key===null||e.key===tavernStorageKey(roomId)||e.key===lifeStorageKey(roomId)||e.key===activeKey)refresh();};window.addEventListener("storage",onStorage);
  return()=>{live.current=false;window.removeEventListener("storage",onStorage);};
 },[roomId]);
 const valid=async()=>live.current&&(!available||OBR.isReady&&OBR.room.id===roomId&&await OBR.player.getRole()==="GM"&&OBR.room.id===roomId)&&live.current;
 const perform=async(fn:()=>Promise<TavernLibrary>)=>{
  if(pending.current||!loaded)return false;pending.current=true;setBusy(true);setError("");
  try{const next=await fn();if(live.current){setLib(next);setLife(readLifeRegister(roomId));}return true;}
  catch(e){if(live.current)setError(e instanceof Error&&["wizardConflict","bookingCatalogConflict","lifeCatalogConflict","eventCatalogConflict","gameCatalogConflict"].includes(e.message)?e.message:"error");return false;}
  finally{pending.current=false;if(live.current)setBusy(false);}
 };
 const tavern=lib.establishments.find(x=>x.id===active);
 const filtered=lib.establishments.filter(x=>(kind==="all"||x.kind===kind)&&(standing==="all"||x.standing===standing)&&(style==="all"||(x.appearance?.theme??"rustic")===style));
 const startEdit=(value?:Tavern)=>{setEditing(value);setError("");setMode("wizard");};
 const activate=async(id:string)=>{
  let shareFailed=false;
  const ok=await perform(async()=>{shareFailed=await changeActiveTavern(roomId,id,valid,available);return readTaverns(roomId);});
  if(!ok||!live.current)return;
  setActive(id);setSelected(id);setCategory("meal");setView("preview");setMode(id?"active":"library");
  if(shareFailed)setError("closeShareWarning");
 };
 const exportPlace=async(id:string)=>{try{if(!await valid())throw Error("scope");const place=readTaverns(roomId).establishments.find(t=>t.id===id);if(!place)throw Error("scope");const data=createTavernTemplate(place,readLifeRegister(roomId).establishments.find(e=>e.tavernId===id));const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="tavern-"+id+".json";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch{if(live.current)setError("templateError");}};
 const importPlace=async(file:File)=>{try{if(file.size>MAX_TEMPLATE_BYTES)throw Error("invalid");const data=instantiateTavernTemplate(JSON.parse(await file.text()));if(!await valid())return;const ok=await perform(()=>saveTavernDraft(roomId,valid,data.tavern,data.life.people,data.life.rumors));if(ok)setSelected(data.tavern.id);}catch{if(live.current)setError("templateError");}};
 const price=(n:number)=>formatTavernPrice(n,tavern?.currency??"",language);
 return <>
 {error?<p role="alert" className="core-ws-error">{tr(error)}</p>:null}
 {loaded&&mode==="wizard"?<TavernWizard key={editing?.id??"new"} roomId={roomId} available={available} initial={editing} initialLife={editing?life.establishments.find(e=>e.tavernId===editing.id)??emptyLife(editing.id):undefined} busy={busy} onCancel={()=>{setMode("library");setError("");}} onSave={async(draft,entry,base)=>{const ok=await perform(()=>saveTavernDraft(roomId,valid,draft,entry.people,entry.rumors,base));if(ok){setSelected(draft.id);setMode("library");}return ok;}} onDelete={editing?async()=>{const ok=await perform(async()=>{const result=await deleteTavern(roomId,valid,editing.id,available);if(result.shareFailed&&live.current)setError("deleteShareWarning");return result.library;});if(ok){if(active===editing.id)setActive("");if(selected===editing.id)setSelected("");setEditing(undefined);setMode("library");}return ok;}:undefined}/>:null}
 {loaded&&(mode==="library"||mode==="active"&&!tavern)?<section className="core-ws-surface"><div className="core-ws-line"><h2>{tr("library")}</h2><input ref={importInput} type="file" accept=".json,application/json" hidden onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void importPlace(file);}}/><button type="button" disabled={busy||lib.establishments.length>=MAX_ESTABLISHMENTS} onClick={()=>importInput.current?.click()}><Upload size={14}/>{tr("templateImport")}</button><button type="button" disabled={busy||lib.establishments.length>=MAX_ESTABLISHMENTS} onClick={()=>startEdit()}><Plus size={14}/>{tr("new")}</button></div>
 <p>{tr("templateHint")}</p><div className="tavern-library-filters"><label>{tr("kind")}<select value={kind} onChange={e=>setKind(e.target.value as typeof kind)}><option value="all">{tr("filterAll")}</option>{kinds.map(k=><option key={k} value={k}>{tr("kind."+k)}</option>)}</select></label><label>{tr("standing")}<select value={standing} onChange={e=>setStanding(e.target.value as typeof standing)}><option value="all">{tr("filterAll")}</option>{standings.map(k=><option key={k} value={k}>{tr("standing."+k)}</option>)}</select></label><label>{tr("visualStyle")}<select value={style} onChange={e=>setStyle(e.target.value as typeof style)}><option value="all">{tr("filterAll")}</option>{eras.map(era=><optgroup key={era} label={tr("era."+era)}>{themesForEra(era).map(k=><option key={k} value={k}>{tr("theme."+k)}</option>)}</optgroup>)}<optgroup label={tr("legacyThemes")}>{tavernThemes.filter(k=>!eras.some(era=>themesForEra(era).includes(k))).map(k=><option key={k} value={k}>{tr("theme."+k)}</option>)}</optgroup></select></label></div>
 {filtered.length?filtered.map(x=>{const a=x.appearance??defaultAppearance(),entry=life.establishments.find(e=>e.tavernId===x.id);return <article key={x.id} className="tavern-life-card tavern-library-card"><button type="button" className="tavern-library-summary" aria-expanded={selected===x.id} onClick={()=>setSelected(selected===x.id?"":x.id)}>{a.imageUrl?<img src={a.imageUrl} alt="" referrerPolicy="no-referrer" loading="lazy" decoding="async"/>:<Beer size={25}/>}<span><strong>{x.name}</strong><small>{tr("kind."+x.kind)} · {tr("standing."+x.standing)} · {tr("theme."+a.theme)}</small>{x.subtitle?<small>{x.subtitle}</small>:null}{active===x.id?<small>{tr("activePlace")}</small>:null}</span></button>
 {selected===x.id?<div className="tavern-library-details"><strong>{tr("selectedPlace")}</strong>{x.owner?<p>{tr("owner")} : {x.owner}</p>:null}{x.description?<p>{x.description}</p>:null}<p>{t("tavern.wizardNpcCount",{count:entry?.people.length??0})} · {t("tavern.wizardCount",{count:x.items.length})}</p>{entry?.people.length?<p>{tr("people")} : {entry.people.map(p=>p.name).join(", ")}</p>:null}</div>:null}
 <div className="core-ws-actions"><button type="button" disabled={busy} onClick={()=>void exportPlace(x.id)}><Download size={14}/>{tr("templateExport")}</button><button type="button" disabled={busy} onClick={()=>startEdit(x)}><Edit3 size={14}/>{tr("edit")}</button><button type="button" disabled={busy} onClick={()=>void activate(x.id)}><Play size={14}/>{tr(active===x.id?"activePlace":"activate")}</button></div></article>;}):<p>{tr(lib.establishments.length?"noFiltered":"empty")}</p>}
 </section>:null}
 {loaded&&mode==="active"&&tavern?<><section className="core-ws-surface"><div className="core-ws-line"><strong>{tavern.name}</strong><small>{tr("activePlace")}</small></div><p>{tr("dialogueReadyHint")}</p><div className="core-ws-actions"><button type="button" onClick={()=>setMode("library")}><ArrowLeft size={14}/>{tr("backLibrary")}</button><button type="button" disabled={busy} onClick={()=>void activate("")}><Square size={14}/>{tr("deactivate")}</button></div></section>
 <SectionTabs<View> className="tavern-active-tabs" label={tr("title")} value={view} onChange={setView} items={[{id:"preview",label:tr("tab.preview"),icon:<Eye size={16}/>},{id:"stays",label:tr("stays"),icon:<BedDouble size={16}/>},{id:"rest",label:tr("rest"),icon:<BedDouble size={16}/>},{id:"orders",label:tr("orders"),icon:<Receipt size={16}/>},{id:"life",label:tr("life"),icon:<Users size={16}/>},{id:"immersion",label:tr("immersion"),icon:<Music size={16}/>}]}/>
 {view==="preview"?<>{available?<TavernSharing roomId={roomId} tavern={tavern} active={liveSession.host}/>:null}<TavernPreview key={tavern.id} tavern={tavern} category={category} onCategoryChange={setCategory} price={price}/></>:null}
 {view==="stays"?<TavernReservations key={tavern.id} roomId={roomId} available={available} tavern={tavern}/>:null}
 {view==="rest"?<TavernRest roomId={roomId} available={available}/>:null}
 {view==="life"?<TavernLife key={tavern.id} roomId={roomId} available={available} tavern={tavern}/>:null}
 {view==="immersion"?<TavernImmersion key={tavern.id} roomId={roomId} available={available} tavern={tavern} busy={busy} onSave={(appearance,ambience)=>perform(()=>modifyTaverns(roomId,valid,l=>({...l,establishments:l.establishments.map(x=>x.id===tavern.id?{...x,appearance,ambience}:x)})))}/>:null}
 {view==="orders"?<TavernOrders roomId={roomId} orders={liveSession.orders.filter(o=>o.tavernId?o.tavernId===tavern.id:o.tavernName===tavern.name)} invalid={liveSession.ordersInvalid} available={available}/>:null}</>:null}
 </>;
}
