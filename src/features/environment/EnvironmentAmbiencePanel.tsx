import {Library,Save,Check,Copy,Trash2,Pencil,Download,Upload,TreePine,Mountain,Waves,Sun,DoorClosed,Building2,Sparkles,SlidersHorizontal,Clock} from "lucide-react";
import {WeatherGlyph} from "./EnvironmentWeatherPicker";
import {SectionTabs} from "../../shared/components/SectionTabs";
import {useEnvironmentDraft} from "./EnvironmentDraftGuard";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneMetadata,subscribeSceneReady,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {AMBIENCE_CATEGORIES,BUILTIN_AMBIENCES,MAX_AMBIENCE_BYTES,ambienceLibraryKey,emptyAmbiences,defaultAmbienceParts,selectedAmbienceParts,captureAmbience,mergeAmbiences,parseAmbienceLibrary,type AmbienceCategory,type AmbienceLibrary} from "./ambienceModel";
import {readAmbiences,writeAmbiences,readAmbienceScene,applySceneAmbience} from "./ambienceService";
import {parseZones,ZONE_SCENE_KEY,emptyZones,type ZoneScene} from "./zoneModel";
const CATEGORY_ICONS={forest:TreePine,mountain:Mountain,sea:Waves,desert:Sun,underground:DoorClosed,urban:Building2,magic:Sparkles,custom:SlidersHorizontal} as const;
export function EnvironmentAmbiencePanel({obr,calendarEnabled}:{obr:ObrReadyState;calendarEnabled:boolean}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.ambiences."+key);
 const [library,setLibrary]=useState<AmbienceLibrary>(emptyAmbiences),[zones,setZones]=useState<ZoneScene>(emptyZones);
 const [room,setRoom]=useState(""),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
 const [source,setSource]=useState<"builtin"|"personal">("builtin"),[filter,setFilter]=useState(""),[id,setId]=useState(""),[name,setName]=useState(""),[category,setCategory]=useState<AmbienceCategory>("custom"),[zone,setZone]=useState(""),[follow,setFollow]=useState(false);
 const [search,setSearch]=useState(""),[parts,setParts]=useState(defaultAmbienceParts);
 const [savedIdentity,setSavedIdentity]=useState(()=>JSON.stringify([name,category]));
 const identityDirty=JSON.stringify([name,category])!==savedIdentity;
 const acceptIdentity=(nextName:string,nextCategory:AmbienceCategory)=>{setName(nextName);setCategory(nextCategory);setSavedIdentity(JSON.stringify([nextName,nextCategory]));};
 useEnvironmentDraft(identityDirty,busy);
 const epoch=useRef(0),input=useRef<HTMLInputElement>(null),lock=useRef(false);
 useEffect(()=>{
  if(!obr.isAvailable||!obr.isReady)return;
  let live=true,rev=0;
  const refresh=async()=>{
   const request=++rev,scene=epoch.current,roomId=OBR.room.id,current=()=>live&&scene===epoch.current&&roomId===OBR.room.id&&request===rev;
   try{if(await OBR.player.getRole()!=="GM"||!current())return;
    setRoom(roomId);setLibrary(readAmbiences(roomId));
    const ok=await OBR.scene.isReady();if(!current())return;setReady(ok);if(!ok)return;
    const meta=await OBR.scene.getMetadata();if(current())setZones(parseZones(meta[ZONE_SCENE_KEY]));
   }catch{if(current())setStatus("error");}
  };
  const reset=()=>{epoch.current++;setReady(false);setZone("");setZones(emptyZones());void refresh();};
  let seen="",role:string|undefined;
  const offs=[subscribeSceneReady(reset),subscribeSceneMetadata(meta=>{const next=JSON.stringify(meta[ZONE_SCENE_KEY]??null);if(next!==seen){seen=next;void refresh();}}),subscribePlayerChange(p=>{if(p.role!==role){role=p.role;reset();}})];
  const storage=(e:StorageEvent)=>{if(e.key===null||e.key===ambienceLibraryKey(OBR.room.id))void refresh();};
  window.addEventListener("storage",storage);void refresh();
  return()=>{live=false;epoch.current++;offs.forEach(off=>off());window.removeEventListener("storage",storage);};
 },[obr.isAvailable,obr.isReady]);
 const normalize=(s:string)=>s.normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase();
 const query=normalize(search.trim());
 const list=(source==="builtin"?BUILTIN_AMBIENCES:library.presets).filter(p=>(!filter||p.category===filter)&&(!query||normalize(source==="builtin"?tr(p.name):p.name).includes(query)));
 const preset=(source==="builtin"?BUILTIN_AMBIENCES:library.presets).find(p=>p.id===id);
 const selectedParts=selectedAmbienceParts(parts,!!preset?.zoneStyle&&!!zone);
 const canApply=Object.values(selectedParts).some(Boolean);
 const select=(value:string)=>{if(value===id)return;if(identityDirty&&!window.confirm(t("environment.ui.discardNavigation")))return;const p=list.find(x=>x.id===value);if(p){setId(value);acceptIdentity(source==="builtin"?tr(p.name):p.name,p.category);}};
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
 const apply=()=>{if(!preset||!canApply||!window.confirm(tr("confirmParts")))return;void run(async current=>{
  const ok=await applySceneAmbience(preset,calendarEnabled&&follow,preset.zoneStyle&&zone?zone:undefined,current,selectedParts);
  if(!ok)throw Error("conflict");if(current())setStatus("applied");
 });};
 const copy=()=>{if(!preset)return;void run(async current=>{const p={...preset,id:crypto.randomUUID(),name:name.trim()||preset.name,category};saveLocal({...library,presets:[...library.presets,p]},current);setSource("personal");setFilter("");setSearch("");setId(p.id);acceptIdentity(p.name,p.category);});};
 const rename=()=>{if(!preset||source!=="personal")return;void run(async current=>{saveLocal({...library,presets:library.presets.map(p=>p.id===preset.id?{...p,name:name.trim(),category}:p)},current);setFilter("");acceptIdentity(name.trim(),category);});};
 const remove=()=>{if(!preset||source!=="personal"||!window.confirm(tr("deleteConfirm")))return;void run(async current=>{saveLocal({...library,presets:library.presets.filter(p=>p.id!==preset.id)},current);setId("");acceptIdentity("","custom");});};
 const download=()=>void run(async current=>{if(!current())return;const blob=new Blob([JSON.stringify(library,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="tgm-ambiances.json";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 const upload=(file:File)=>void run(async current=>{if(file.size>MAX_AMBIENCE_BYTES)throw Error("size");const incoming=parseAmbienceLibrary(JSON.parse(await file.text()));if(!current()||!window.confirm(tr("importConfirm")))return;saveLocal(mergeAmbiences(library,incoming,()=>crypto.randomUUID()),current);});
 return <section className="core-ws-surface core-ws-section">
  <h2><Library size={16} aria-hidden="true"/>{tr("title")}</h2><p>{tr("help")}</p>
  <SectionTabs<"builtin"|"personal"> label={tr("title")} value={source} items={([{id:"builtin",label:tr("builtin")+" ("+BUILTIN_AMBIENCES.length+")"},{id:"personal",label:tr("personal")+" ("+library.presets.length+")"}] as const)} onChange={s=>{if(!busy&&(!identityDirty||window.confirm(t("environment.ui.discardNavigation")))){setSource(s);setId("");acceptIdentity("","custom");}}}/> 
  <label>{tr("category")} <select value={filter} disabled={busy} onChange={e=>{setFilter(e.target.value);}}><option value="">{tr("all")}</option>{AMBIENCE_CATEGORIES.map(c=><option key={c} value={c}>{tr(c)}</option>)}</select></label>
  <label>{tr("search")} <input type="search" maxLength={80} value={search} disabled={busy} onChange={e=>{setSearch(e.target.value);}}/></label>
  <div className="env-library-grid" role="group" aria-label={tr("choose")}>
   {list.map(p=>{const Icon=CATEGORY_ICONS[p.category];return <button type="button" className="env-ambience-tile" key={p.id} disabled={busy} aria-pressed={preset?.id===p.id} onClick={()=>select(p.id)}>
    <span className="env-ambience-icon" data-category={p.category}><Icon size={24}/>{preset?.id===p.id&&<Check size={14} className="env-tile-check"/>}</span>
    <strong>{source==="builtin"?tr(p.name):p.name}</strong>
    <small>{tr(p.category)}</small>
    <span className="env-ambience-meta"><Clock size={12}/>{String(Math.floor(p.solar.minute/60)).padStart(2,"0")}:{String(p.solar.minute%60).padStart(2,"0")}{p.weather.kinds.map(k=><WeatherGlyph key={k} kind={k} size={13}/>)}</span>
   </button>;})}
  </div>
  {!list.length&&<p role="status">{t("environment.ui.noAmbiences")}</p>}
  {preset&&<p className="env-status">{preset.weather.kinds.map(k=>t("environment.effect."+k)).join(", ")||t("environment.none")} · {String(Math.floor(preset.solar.minute/60)).padStart(2,"0")}:{String(preset.solar.minute%60).padStart(2,"0")} {preset.zoneStyle?.fx?.fluid&&preset.zoneStyle.fx.fluid!=="none"?" · "+t("environment.fx."+preset.zoneStyle.fx.fluid):""}</p>}
  {preset&&<EnvironmentDisclosure label={t("environment.ui.details")}><dl><dt>{tr("solarProfile")}</dt><dd>{preset.solar.cycles?.length?tr("advancedProfile"):tr("legacyProfile")}</dd><dt>{tr("zoneStyle")}</dt><dd>{preset.zoneStyle?tr("available"):tr("unavailable")}</dd>{preset.zoneStyle?.fx?.atmosphere&&<><dt>{tr("atmosphere")}</dt><dd>{t("environment.fx.atmosphere."+preset.zoneStyle.fx.atmosphere.kind)}</dd></>}</dl></EnvironmentDisclosure>}
  <label>{tr("zone")} <select value={zone} disabled={busy||!ready} onChange={e=>setZone(e.target.value)}><option value="">{tr("noZone")}</option>{zones.zones.map(z=><option key={z.id} value={z.id}>{z.name}</option>)}</select></label>
  <EnvironmentDisclosure label={tr("parts")}>
   {(["weather","solar","ambient","zone"] as const).map(key=><label key={key}><input type="checkbox" checked={parts[key]} disabled={busy||key==="zone"&&!preset?.zoneStyle} onChange={e=>setParts(old=>({...old,[key]:e.target.checked}))}/> {tr("part."+key)}</label>)}
   <small>{tr("partsHelp")}</small>
  </EnvironmentDisclosure>
  <label><input type="checkbox" checked={follow&&calendarEnabled} disabled={!calendarEnabled||busy} onChange={e=>setFollow(e.target.checked)}/> {tr("follow")}</label>
  <button type="button" disabled={busy||!ready||!preset||!canApply} className="env-primary" onClick={apply}><Check size={14}/>{tr("apply")}</button>
  <EnvironmentDisclosure label={t("environment.ui.manageAmbiences")}>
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
