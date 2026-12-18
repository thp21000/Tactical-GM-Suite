import {useEnvironmentDraft} from "./EnvironmentDraftGuard";
import {spatialSceneStatus} from "./spatialFilterPreviewModel";
import {Shield,Check} from "lucide-react";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {useI18n} from "../../i18n";
import {subscribeSceneReady,subscribeSceneMetadata,subscribeSceneItems} from "../../core/obr/sdkEvents";
import {FOG_COMPAT_KEY,parseFogCompatibility,protectFog,unknownFog,type FogCompatibility,type FogIndicators} from "./fogCompatibilityModel";
import {readFogItems,readFogFilled,fogIndicators,localFogSignature,writeFogCompatibility} from "./fogCompatibilityService";
export function EnvironmentFogCompatibility({obr,gm}:{obr:ObrReadyState;gm:boolean}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.compat."+key);
 const [mode,setMode]=useState<FogCompatibility>("auto"),[draft,setDraft]=useState<FogCompatibility>("auto");
 const [signals,setSignals]=useState<FogIndicators>(unknownFog),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
 const epoch=useRef(0),saved=useRef<FogCompatibility|null>(null);
 useEffect(()=>{
  if(!obr.isAvailable||!obr.isReady)return;
  let live=true,rev=0,timer:ReturnType<typeof setTimeout>|undefined,seen="",sharedSeen="",metaSeen="";
  const refresh=()=>{
   const request=++rev;if(timer!==undefined)clearTimeout(timer);
   timer=setTimeout(()=>{void (async()=>{
    const scene=epoch.current,room=OBR.room.id,current=()=>live&&scene===epoch.current&&room===OBR.room.id&&request===rev;
    try{
     const ok=await OBR.scene.isReady();if(!current())return;setReady(ok);if(!ok){setSignals(unknownFog());return;}
     const [meta,items,local,filled]=await Promise.all([OBR.scene.getMetadata(),OBR.scene.items.getItems(),readFogItems(),readFogFilled()]);
     if(!current())return;
     const next=parseFogCompatibility(meta[FOG_COMPAT_KEY]);
     setMode(next);if(saved.current!==next){saved.current=next;setDraft(next);}
     setSignals(fogIndicators(items,local,filled));if(local)seen=localFogSignature(local);
    }catch{if(current())setSignals(unknownFog());}
   })();},120);
  };
  const reset=()=>{epoch.current++;saved.current=null;seen="";sharedSeen="";metaSeen="";setReady(false);setMode("auto");setSignals(unknownFog());setStatus("");refresh();};
  const offs=[subscribeSceneReady(reset),subscribeSceneMetadata(meta=>{const next=parseFogCompatibility(meta[FOG_COMPAT_KEY]);if(next!==metaSeen){metaSeen=next;refresh();}}),subscribeSceneItems(items=>{const next=localFogSignature(items);if(next!==sharedSeen){sharedSeen=next;refresh();}}),OBR.scene.local.onChange(items=>{const next=localFogSignature(items);if(next!==seen){seen=next;refresh();}}),OBR.scene.fog.onChange(refresh)];
  refresh();return()=>{live=false;epoch.current++;if(timer!==undefined)clearTimeout(timer);offs.forEach(off=>off());};
 },[obr.isAvailable,obr.isReady]);
 const save=async()=>{
  if(!gm||!ready||busy)return;const scene=epoch.current,room=OBR.room.id,current=()=>scene===epoch.current&&room===OBR.room.id;
  setBusy(true);setStatus("");
  try{const ok=await writeFogCompatibility(draft,current);if(current()){if(ok){setMode(draft);saved.current=draft;}setStatus(ok?"saved":"error");}}
  catch{if(current())setStatus("error");}finally{setBusy(false);}
 };
 useEnvironmentDraft(gm&&ready&&draft!==mode,busy);
 return <section className="core-ws-surface core-ws-section">
  <h2><Shield size={16} aria-hidden="true"/>{tr("title")}</h2><p>{tr("help")}</p>
  {!ready?<p>{t("environment.render.noScene")}</p>:<>
   <p role="status">{tr(!signals.known?"unknown":protectFog(mode,signals)?"protected":"normal")}</p>
   <p>{t("environment.spatial."+spatialSceneStatus(mode,signals))}</p>
   {gm&&<>
    <label>{tr("mode")} <select value={draft} onChange={e=>setDraft(e.target.value as FogCompatibility)}><option value="auto">{tr("auto")}</option><option value="external">{tr("external")}</option></select></label>
    <button type="button" disabled={busy} className="env-primary" onClick={()=>void save()}><Check size={14}/>{tr("apply")}</button>
    <EnvironmentDisclosure label={t("environment.ui.details")}>
    {signals.known&&<dl><dt>{tr("walls")}</dt><dd>{signals.walls}</dd><dt>{tr("lights")}</dt><dd>{signals.lights}</dd><dt>{tr("fog")}</dt><dd>{signals.fog?"✓":"—"}</dd></dl>}
    <p>{tr("instructions")}</p><p>{tr("overlay")}</p></EnvironmentDisclosure>
   </>}
  </>}
  {status&&<p role="status">{tr(status)}</p>}<p className="core-ws-muted">{tr("note")}</p>
 </section>;
}
