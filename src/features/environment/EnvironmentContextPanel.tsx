import {Workflow,Save} from "lucide-react";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneMetadata,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {readAmbiences} from "./ambienceService";
import {BUILTIN_AMBIENCES,ambienceLibraryKey,type Ambience} from "./ambienceModel";
import {readTaverns} from "../tavern/tavernStorage";
import {tavernStorageKey} from "../tavern/tavernModel";
import {CONTEXT_CONFIG_KEY,CONTEXT_SLOTS,parseContextConfig,activeContext,type ContextConfig,type ContextActive} from "./contextAmbienceModel";
import {writeContextConfig,createContextExpiry} from "./contextAmbienceService";
export function EnvironmentContextPanel({obr,gm}:{obr:ObrReadyState;gm:boolean}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.context."+key);
 const [config,setConfig]=useState<ContextConfig|null>(null),[slots,setSlots]=useState<ContextConfig["slots"]>({}),[tavernId,setTavernId]=useState("");
 const [active,setActive]=useState<ContextActive|null>(null),[presets,setPresets]=useState<Ambience[]>([]),[taverns,setTaverns]=useState<{id:string;name:string}[]>([]);
 const [self,setSelf]=useState(""),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
 const epoch=useRef(0),saved=useRef(""),role=useRef(gm),lock=useRef(false);role.current=gm;
 useEffect(()=>{
  if(!obr.isAvailable||!obr.isReady)return;
  let live=true,rev=0;
  const expiry=createContextExpiry(()=>setActive(null));
  const refresh=async()=>{
   const request=++rev,generation=epoch.current,room=OBR.room.id,current=()=>live&&generation===epoch.current&&room===OBR.room.id&&request===rev;
   try{
    const ok=await OBR.scene.isReady();if(!current())return;setReady(ok);if(!ok)return;
    const meta=await OBR.scene.getMetadata();if(!current())return;
    const next=parseContextConfig(meta[CONTEXT_CONFIG_KEY]),signature=JSON.stringify(next);
    setConfig(next);if(saved.current!==signature){saved.current=signature;setSlots(next?.slots??{});setTavernId(next?.tavernId??"");}
    setActive(activeContext(meta));expiry.update(meta);
    if(gm&&await OBR.player.getRole()==="GM"&&current()){
     const id=await OBR.player.getId();if(!current())return;setSelf(id);setPresets([...BUILTIN_AMBIENCES,...readAmbiences(room).presets]);setTaverns(readTaverns(room).establishments.map(x=>({id:x.id,name:x.name})));
    }
   }catch{if(current())setStatus("error");}
  };
  const reset=()=>{epoch.current++;saved.current="";expiry.clear();setActive(null);setReady(false);setConfig(null);setSlots({});setTavernId("");void refresh();};
  let seen="";
  const offs=[subscribeSceneReady(reset),subscribeSceneMetadata(meta=>{const sig=JSON.stringify([meta[CONTEXT_CONFIG_KEY],activeContext(meta)]);if(sig!==seen){seen=sig;void refresh();}})];
  const storage=(e:StorageEvent)=>{if(e.key===null||[ambienceLibraryKey(OBR.room.id),tavernStorageKey(OBR.room.id)].includes(e.key))void refresh();};
  window.addEventListener("storage",storage);void refresh();
  return()=>{live=false;epoch.current++;expiry.clear();offs.forEach(off=>off());window.removeEventListener("storage",storage);};
 },[obr.isAvailable,obr.isReady,gm]);
 const save=async()=>{
  if(!gm||!ready||!self||lock.current)return;
  const generation=epoch.current,room=OBR.room.id,current=()=>role.current&&generation===epoch.current&&room===OBR.room.id;
  const next=parseContextConfig({v:1,owner:self,revision:crypto.randomUUID(),slots,...(tavernId?{tavernId}:{})});
  if(!next){setStatus("error");return;}lock.current=true;setBusy(true);setStatus("");
  try{const ok=await writeContextConfig(next,config,current);if(current()){if(ok){setConfig(next);saved.current=JSON.stringify(next);}setStatus(ok?"saved":"error");}}
  catch{if(current())setStatus("error");}finally{lock.current=false;setBusy(false);}
 };
 return <section className="core-ws-surface core-ws-section">
  <h2><Workflow size={16} aria-hidden="true"/>{tr("title")}</h2><p role="status">{active?tr("active")+" : "+tr(active.slot):tr("base")}</p>
  {active&&<small>{tr("baseSettings")}</small>}
  {gm&&<><p>{tr("help")}</p>{!ready?<p>{t("environment.render.noScene")}</p>:<>
   {config&&config.owner!==self&&<p>{tr("otherOwner")}</p>}
   <EnvironmentDisclosure label={t("environment.ui.contextConfigure")}>
   {CONTEXT_SLOTS.map(slot=><label key={slot}>{tr(slot)} <select disabled={busy} value={slots[slot]??""} onChange={e=>{const value=e.target.value;setSlots(old=>{const next={...old};if(value)next[slot]=value;else delete next[slot];return next;});}}><option value="">{tr("none")}</option>{presets.map(p=><option key={p.id} value={p.id}>{p.id.startsWith("builtin-")?t("environment.ambiences."+p.name):p.name}</option>)}{slots[slot]&&!presets.some(p=>p.id===slots[slot])&&<option value={slots[slot]}>{tr("missing")}</option>}</select></label>)}
   <label>{tr("tavernSelect")} <select value={tavernId} disabled={busy} onChange={e=>setTavernId(e.target.value)}><option value="">{tr("none")}</option>{taverns.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}{tavernId&&!taverns.some(x=>x.id===tavernId)&&<option value={tavernId}>{tr("missing")}</option>}</select></label>
   <button type="button" disabled={busy||!self||!!slots.tavern&&!tavernId} className="env-primary" onClick={()=>void save()}><Save size={14}/>{tr("save")}</button>
   </EnvironmentDisclosure>
  </>}{status&&<p role="status">{tr(status)}</p>}<EnvironmentDisclosure label={t("environment.ui.details")}><p>{tr("note")}</p></EnvironmentDisclosure></>}
 </section>;
}
