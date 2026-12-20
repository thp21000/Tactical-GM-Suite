import {EnvironmentCatalogToolbar} from "./EnvironmentCatalogToolbar";
import {catalogMatches} from "./environmentCatalogSearch";
import {ACTIVE_AMBIENCE_KEY,parseActiveAmbience,type ActiveAmbience} from "./ambienceActiveModel";
import {EnvironmentPreviewArt} from "./EnvironmentPreviewArt";
import {Library,Save,Check,Copy,Trash2,Pencil,Download,Upload,TreePine,Mountain,Waves,Sun,DoorClosed,Building2,Sparkles,SlidersHorizontal,Settings,Palette,Lightbulb,Layers,Minus} from "lucide-react";
import {WeatherGlyph} from "./EnvironmentWeatherPicker";
import {SectionTabs} from "../../shared/components/SectionTabs";
import {useEnvironmentDraft} from "./EnvironmentDraftGuard";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneMetadata,subscribeSceneReady,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {AMBIENCE_CATEGORIES,BUILTIN_AMBIENCES,MAX_AMBIENCE_BYTES,ambienceLibraryKey,emptyAmbiences,defaultAmbienceParts,selectedAmbienceParts,captureAmbience,mergeAmbiences,parseAmbienceLibrary,type Ambience,type AmbienceCategory,type AmbienceLibrary} from "./ambienceModel";
import {readAmbiences,writeAmbiences,readAmbienceScene,applySceneAmbience,removeSceneAmbience} from "./ambienceService";
import {parseZones,ZONE_SCENE_KEY,emptyZones,type ZoneScene} from "./zoneModel";
const CATEGORY_ICONS={forest:TreePine,mountain:Mountain,sea:Waves,desert:Sun,underground:DoorClosed,urban:Building2,magic:Sparkles,custom:SlidersHorizontal} as const;
export function EnvironmentAmbiencePanel({obr,calendarEnabled}:{obr:ObrReadyState;calendarEnabled:boolean}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.ambiences."+key);
 const [library,setLibrary]=useState<AmbienceLibrary>(emptyAmbiences),[zones,setZones]=useState<ZoneScene>(emptyZones);
 const [active,setActive]=useState<ActiveAmbience|null>(null);
 const [room,setRoom]=useState(""),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
 const [source,setSource]=useState<"builtin"|"personal">("builtin"),[filter,setFilter]=useState(""),[id,setId]=useState(""),[name,setName]=useState(""),[category,setCategory]=useState<AmbienceCategory>("custom"),[zone,setZone]=useState(""),[follow,setFollow]=useState(false),[optionsOpen,setOptionsOpen]=useState(false);
 const [search,setSearch]=useState(""),[parts,setParts]=useState(defaultAmbienceParts);
 const [savedIdentity,setSavedIdentity]=useState(()=>JSON.stringify([name,category]));
 const identityDirty=JSON.stringify([name,category])!==savedIdentity;
 const acceptIdentity=(nextName:string,nextCategory:AmbienceCategory)=>{setName(nextName);setCategory(nextCategory);setSavedIdentity(JSON.stringify([nextName,nextCategory]));};
 useEnvironmentDraft(identityDirty,busy);
 const epoch=useRef(0),input=useRef<HTMLInputElement>(null),lock=useRef(false),optionsPanel=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(optionsOpen)optionsPanel.current?.scrollIntoView({block:"nearest"});},[optionsOpen,id]);
 useEffect(()=>{
  if(!obr.isAvailable||!obr.isReady)return;
  let live=true,rev=0;
  const refresh=async()=>{
   const request=++rev,scene=epoch.current,roomId=OBR.room.id,current=()=>live&&scene===epoch.current&&roomId===OBR.room.id&&request===rev;
   try{if(await OBR.player.getRole()!=="GM"||!current())return;
    setRoom(roomId);setLibrary(readAmbiences(roomId));
    const ok=await OBR.scene.isReady();if(!current())return;setReady(ok);if(!ok)return;
    const meta=await OBR.scene.getMetadata();if(current()){setZones(parseZones(meta[ZONE_SCENE_KEY]));setActive(parseActiveAmbience(meta[ACTIVE_AMBIENCE_KEY]));}
   }catch{if(current())setStatus("error");}
  };
  const reset=()=>{epoch.current++;setReady(false);setZone("");setZones(emptyZones());setActive(null);void refresh();};
  let seen="",role:string|undefined;
  const offs=[subscribeSceneReady(reset),subscribeSceneMetadata(meta=>{const next=JSON.stringify([meta[ZONE_SCENE_KEY]??null,meta[ACTIVE_AMBIENCE_KEY]??null]);if(next!==seen){seen=next;void refresh();}}),subscribePlayerChange(p=>{if(p.role!==role){role=p.role;reset();}})];
  const storage=(e:StorageEvent)=>{if(e.key===null||e.key===ambienceLibraryKey(OBR.room.id))void refresh();};
  window.addEventListener("storage",storage);void refresh();
  return()=>{live=false;epoch.current++;offs.forEach(off=>off());window.removeEventListener("storage",storage);};
 },[obr.isAvailable,obr.isReady]);
 const available=source==="builtin"?BUILTIN_AMBIENCES:library.presets;
 const list=available.filter(p=>(!filter||p.category===filter)&&catalogMatches(search,source==="builtin"?tr(p.name):p.name,tr(p.category),...p.weather.kinds.map(k=>t("environment.render.kind."+k))));
 const preset=(source==="builtin"?BUILTIN_AMBIENCES:library.presets).find(p=>p.id===id);
 const partsFor=(p:Ambience)=>selectedAmbienceParts({...parts,solar:parts.solar&&!!p.solar.colorGrade},!!p.zoneStyle&&!!zone);
 const canApply=!!preset&&Object.values(partsFor(preset)).some(Boolean);
 const displayName=(p:Ambience)=>source==="builtin"?tr(p.name):p.name;
 const select=(value:string,open=false)=>{if(busy)return false;if(value===id){if(open)setOptionsOpen(old=>!old);return true;}if(identityDirty&&!window.confirm(t("environment.ui.discardNavigation")))return false;const p=list.find(x=>x.id===value);if(!p)return false;setId(value);setOptionsOpen(open);acceptIdentity(displayName(p),p.category);return true;};
 const run=async(action:(current:()=>boolean)=>Promise<void>)=>{
  if(lock.current||!room)return;lock.current=true;setBusy(true);setStatus("");
  const generation=epoch.current,current=()=>generation===epoch.current&&room===OBR.room.id;
  try{if(await OBR.player.getRole()!=="GM"||!current())return;await action(current);}
  catch{if(current())setStatus("error");}finally{lock.current=false;setBusy(false);}
 };
 const saveLocal=(next:AmbienceLibrary,current:()=>boolean)=>{if(!current())return;setLibrary(writeAmbiences(room,library,next));setStatus("saved");};
 const capture=()=>void run(async current=>{
  const scene=await readAmbienceScene(current);if(!scene||!current())throw Error("scene");
  const selected=zone?scene.zones.zones.find(z=>z.id===zone):undefined;if(zone&&!selected)throw Error("zone");
  const p=captureAmbience(crypto.randomUUID(),name.trim(),category,scene.weather,scene.solar,scene.ambient,selected);if(!p)throw Error("invalid");
  saveLocal({...library,presets:[...library.presets,p]},current);setSource("personal");setFilter("");setSearch("");setId(p.id);acceptIdentity(p.name,p.category);
 });
 const activePreset=active&&(BUILTIN_AMBIENCES.find(p=>p.id===active.id)??library.presets.find(p=>p.id===active.id));
 const activeName=activePreset?.id.startsWith("builtin-")?tr(activePreset.name):activePreset?.name??active?.name??"";
 const deactivate=()=>{if(!active||busy||!ready||!room)return;const token=active.token;void run(async current=>{const result=await removeSceneAmbience(token,current);if(!result)throw Error("conflict");if(current()){setActive(old=>old?.token===token?null:old);setStatus(result.skipped?"removedPartial":"removed");}});};
 const apply=(p:Ambience)=>{const selected=partsFor(p);if(busy||!ready||!room||!Object.values(selected).some(Boolean))return;
  if(active?.id===p.id){deactivate();return;}
  if(!window.confirm(displayName(p)+"\n\n"+tr(active?"replaceActive":"confirmParts")+(p.zoneStyle&&parts.zone&&!zone?"\n\n"+tr("zoneRequiredHint"):"")))return;
  if(!select(p.id))return;
  const target=p.zoneStyle&&zone?zone:undefined,followWeather=calendarEnabled&&follow;
  void run(async current=>{const result=await applySceneAmbience(p,followWeather,target,current,selected,active?.token);if(!result)throw Error("conflict");if(current()){const scene=await OBR.scene.getMetadata();if(current()){setActive(parseActiveAmbience(scene[ACTIVE_AMBIENCE_KEY]));setStatus(result.skipped?"appliedPartial":"applied");}}});
 };
 const copy=()=>{if(!preset)return;void run(async current=>{const p={...preset,id:crypto.randomUUID(),name:name.trim()||preset.name,category};saveLocal({...library,presets:[...library.presets,p]},current);setSource("personal");setFilter("");setSearch("");setId(p.id);acceptIdentity(p.name,p.category);});};
 const rename=()=>{if(!preset||source!=="personal")return;void run(async current=>{saveLocal({...library,presets:library.presets.map(p=>p.id===preset.id?{...p,name:name.trim(),category}:p)},current);setFilter("");acceptIdentity(name.trim(),category);});};
 const remove=()=>{if(!preset||source!=="personal"||!window.confirm(tr("deleteConfirm")))return;void run(async current=>{saveLocal({...library,presets:library.presets.filter(p=>p.id!==preset.id)},current);setId("");acceptIdentity("","custom");});};
 const download=()=>void run(async current=>{if(!current())return;const blob=new Blob([JSON.stringify(library,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="tgm-ambiances.json";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 const upload=(file:File)=>void run(async current=>{if(file.size>MAX_AMBIENCE_BYTES)throw Error("size");const incoming=parseAmbienceLibrary(JSON.parse(await file.text()));if(!current()||!window.confirm(tr("importConfirm")))return;saveLocal(mergeAmbiences(library,incoming,()=>crypto.randomUUID()),current);});
 return <section className="core-ws-surface core-ws-section">
  <h2><Library size={16} aria-hidden="true"/>{tr("title")}</h2><small>{tr("timeUnchanged")}</small>
  {active&&<div className="env-event-status env-active-ambience" data-active="true"><div className="env-event-status-copy"><strong>{tr("active")}</strong><span>{activeName}</span></div><button type="button" disabled={busy||!ready} onClick={deactivate}><Minus size={14} aria-hidden="true"/>{tr("deactivate")}</button></div>}
  <SectionTabs<"builtin"|"personal"> label={tr("title")} value={source} items={([{id:"builtin",label:tr("builtin")+" ("+BUILTIN_AMBIENCES.length+")"},{id:"personal",label:tr("personal")+" ("+library.presets.length+")"}] as const)} onChange={s=>{if(!busy&&(!identityDirty||window.confirm(t("environment.ui.discardNavigation")))){setSource(s);setId("");setOptionsOpen(false);setFilter("");setSearch("");acceptIdentity("","custom");}}}/> 
  <EnvironmentCatalogToolbar query={search} onQuery={setSearch} count={list.length} total={available.length} disabled={busy} filter={filter} onFilter={setFilter} filterLabel={tr("category")} choices={AMBIENCE_CATEGORIES.filter(c=>available.some(p=>p.category===c)).map(c=>({value:c,label:tr(c)}))} placeholder={tr("search")}/>
  {preset&&optionsOpen&&<div ref={optionsPanel} className="env-item env-ambience-selection">
   <div className="env-event-heading"><strong>{displayName(preset)}</strong><button type="button" disabled={busy} aria-expanded={optionsOpen} onClick={()=>setOptionsOpen(false)}><Settings size={14} aria-hidden="true"/>{tr("closeOptions")}</button></div>
   {(["weather","solar","ambient","zone"] as const).map(key=><label key={key}><input type="checkbox" checked={parts[key]&&(key!=="solar"||!!preset.solar.colorGrade)&&(key!=="zone"||!!preset.zoneStyle)} disabled={busy||key==="zone"&&!preset.zoneStyle||key==="solar"&&!preset.solar.colorGrade} onChange={e=>setParts(old=>({...old,[key]:e.target.checked}))}/> {tr("part."+key)}</label>)}
   {preset.followWeather&&parts.weather&&<label><input type="checkbox" checked={follow&&calendarEnabled} disabled={!calendarEnabled||busy} onChange={e=>setFollow(e.target.checked)}/> {tr("follow")}</label>}
   {preset.zoneStyle&&parts.zone&&<label>{tr("zone")} <select value={zone} disabled={busy||!ready} onChange={e=>setZone(e.target.value)}><option value="">{tr("noZone")}</option>{zones.zones.map(z=><option key={z.id} value={z.id}>{z.name}</option>)}</select></label>}
   <small>{tr("partsHelp")}</small>{preset.zoneStyle&&parts.zone&&!zone&&<p role="status">{tr("zoneRequiredHint")}</p>}{preset.solar.colorGrade&&parts.solar&&<small>{tr("protectedGradeHint")}</small>}
   <button type="button" disabled={busy||!ready||active?.id!==preset.id&&!canApply} className="env-primary" onClick={()=>active?.id===preset.id?deactivate():apply(preset)}>{active?.id===preset.id?<Minus size={14} aria-hidden="true"/>:<Check size={14} aria-hidden="true"/>}{tr(active?.id===preset.id?"deactivate":"apply")}</button>
  </div>}
  <div className="env-library-grid env-preview-grid" role="group" aria-label={tr("choose")}>
   {list.map(p=>{const Icon=CATEGORY_ICONS[p.category],selected=preset?.id===p.id,isActive=active?.id===p.id,label=displayName(p),weatherLabel=p.weather.kinds.map(k=>t("environment.render.kind."+k)).join(" · ")||t("environment.none");return <div className="env-preview-card" data-selected={selected} data-active={isActive} key={p.id}>
    <button type="button" className="env-preview-tile" disabled={busy} aria-pressed={selected} onClick={()=>select(p.id)}>
     <EnvironmentPreviewArt collection="ambience" id={source==="builtin"?p.id:""} category={p.category} selected={isActive}><Icon size={34}/></EnvironmentPreviewArt>
     <span className="env-preview-card-copy"><strong>{label}</strong><small>{tr(p.category)}{isActive?" · "+tr("activeShort"):""}</small></span>
     <span className="env-preview-meta" title={[weatherLabel,p.solar.colorGrade&&tr("part.solar"),p.ambient!=="auto"&&tr("part.ambient"),p.zoneStyle&&tr("part.zone")].filter(Boolean).join(" · ")}>{p.weather.kinds.length?p.weather.kinds.map(k=><span key={k} title={t("environment.render.kind."+k)} aria-label={t("environment.render.kind."+k)}><WeatherGlyph kind={k} size={13}/></span>):<small>{t("environment.none")}</small>}{p.solar.colorGrade&&<span title={tr("part.solar")} aria-label={tr("part.solar")}><Palette size={13}/></span>} {p.ambient!=="auto"&&<span title={tr("part.ambient")} aria-label={tr("part.ambient")}><Lightbulb size={13}/></span>} {p.zoneStyle&&<span title={tr("part.zone")} aria-label={tr("part.zone")}><Layers size={13}/></span>}</span>
    </button>
    <div className="env-preview-card-actions">
     <button type="button" className="env-preview-action" disabled={busy||!ready||!isActive&&!Object.values(partsFor(p)).some(Boolean)} aria-label={tr(isActive?"deactivate":"apply")+" — "+label} onClick={()=>isActive?deactivate():apply(p)}>{isActive?<Minus size={13} aria-hidden="true"/>:<Check size={13} aria-hidden="true"/>}{tr(isActive?"deactivate":"apply")}</button>
     <button type="button" className="env-preview-gear" disabled={busy} aria-expanded={selected&&optionsOpen} title={tr("parts")} aria-label={tr("parts")+" — "+label} onClick={()=>select(p.id,true)}><Settings size={15} aria-hidden="true"/></button>
    </div>
   </div>;})}
  </div>
  <EnvironmentDisclosure label={t("environment.ui.manageAmbiences")}>
  <label>{tr("zone")} <select value={zone} disabled={busy||!ready} onChange={e=>setZone(e.target.value)}><option value="">{tr("noZone")}</option>{zones.zones.map(z=><option key={z.id} value={z.id}>{z.name}</option>)}</select></label>
  <label>{tr("name")} <input maxLength={80} disabled={busy} value={name} onChange={e=>setName(e.target.value)}/></label>
  <label>{tr("category")} <select value={category} disabled={busy} onChange={e=>setCategory(e.target.value as AmbienceCategory)}>{AMBIENCE_CATEGORIES.map(c=><option key={c} value={c}>{tr(c)}</option>)}</select></label>
  <div className="core-ws-actions">
   <button type="button" disabled={busy||!ready||!name.trim()} className="env-primary" onClick={capture}><Save size={14}/>{tr("capture")}</button>
   <button type="button" disabled={busy||!preset||!room} onClick={copy}><Copy size={14}/>{tr("copy")}</button>
   {source==="personal"&&<><button type="button" disabled={busy||!preset||!name.trim()} onClick={rename}><Pencil size={14}/>{tr("rename")}</button><button type="button" disabled={busy||!preset} className="core-ws-danger" onClick={remove}><Trash2 size={14}/>{tr("delete")}</button></>}
  </div></EnvironmentDisclosure>
  <div className="env-transfer core-ws-actions"><button type="button" className="core-ws-icon-button" disabled={busy||!room} title={tr("export")} aria-label={tr("export")} onClick={download}><Download size={16}/></button><button type="button" className="core-ws-icon-button" disabled={busy||!room} title={tr("import")} aria-label={tr("import")} onClick={()=>input.current?.click()}><Upload size={16}/></button>
   <input ref={input} hidden type="file" accept=".json,application/json" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)upload(f);}}/>
  </div>
  {status&&<p role="status">{tr(status)}</p>}<EnvironmentDisclosure label={t("environment.ui.details")}><p>{tr("note")}</p></EnvironmentDisclosure>
 </section>;
}
