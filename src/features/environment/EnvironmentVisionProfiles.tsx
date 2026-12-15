import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneMetadata,subscribeSceneReady,subscribeSceneItems,subscribePlayerChange} from "../../core/obr/sdkEvents";
import type {VisionSystem} from "./environmentModel";
import {sensesFor,defaultVision,parseVision,diagnoseVision,type VisionProfile,type RulesAmbient} from "./visionProfileModel";
import {localFogSignature} from "./fogCompatibilityService";
import {readVisionSnapshot,writeVisionProfile,writeRulesAmbient,type VisionSnapshot} from "./visionProfileService";
import {convertGridToFeet,parseGridScale} from "../range/services/rangeUnits";
export function EnvironmentVisionProfiles({obr,gm,system}:{obr:ObrReadyState;gm:boolean;system:VisionSystem}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.profiles."+key);
 const [snapshot,setSnapshot]=useState<VisionSnapshot|null>(null),[observer,setObserver]=useState(""),[target,setTarget]=useState("");
 const [draft,setDraft]=useState<VisionProfile|null>(null),[ambientDraft,setAmbientDraft]=useState<RulesAmbient>("auto");
 const [status,setStatus]=useState(""),[busy,setBusy]=useState(false),[magic,setMagic]=useState(false);
 const epoch=useRef(0),editing=useRef<{id:string;profile:VisionProfile}|null>(null),refreshRef=useRef<()=>void>(()=>{});
 const roleRef=useRef(gm);roleRef.current=gm;
 useEffect(()=>{
  setSnapshot(null);setObserver("");setTarget("");setDraft(null);editing.current=null;setMagic(false);setStatus("");
  if(!obr.isAvailable||!obr.isReady)return;
  let live=true,rev=0,timer:ReturnType<typeof setTimeout>|undefined,running=false,dirty=false;
  const refresh=()=>{
   dirty=true;if(running)return;if(timer!==undefined)clearTimeout(timer);
   timer=setTimeout(()=>{timer=undefined;void flush();},100);
  };
  const flush=async()=>{
   if(!live||running||!dirty)return;dirty=false;running=true;
   const scene=epoch.current,room=OBR.room.id,request=++rev,current=()=>live&&scene===epoch.current&&room===OBR.room.id&&request===rev;
   try{const next=await readVisionSnapshot(system,current);if(current())setSnapshot(next&&next.gm===roleRef.current?next:null);}
   catch{if(current()){setSnapshot(null);setStatus("error");}}
   finally{running=false;if(dirty&&live)refresh();}
  };
  const reset=()=>{epoch.current++;rev++;setSnapshot(null);setObserver("");setTarget("");setDraft(null);editing.current=null;setMagic(false);refresh();};
  let playerRole:string|undefined,playerId:string|undefined;
  let localSeen="";
  const offs=[OBR.scene.local.onChange(items=>{const sig=localFogSignature(items);if(sig!==localSeen){localSeen=sig;refresh();}}),subscribeSceneReady(reset),subscribeSceneMetadata(refresh),subscribeSceneItems(refresh),OBR.scene.grid.onChange(refresh),subscribePlayerChange(player=>{if(player.role!==playerRole||player.id!==playerId){playerRole=player.role;playerId=player.id;reset();}})];
  refreshRef.current=refresh;refresh();
  return()=>{live=false;epoch.current++;rev++;if(timer!==undefined)clearTimeout(timer);offs.forEach(off=>off());refreshRef.current=()=>{};};
 },[obr.isAvailable,obr.isReady,gm,system]);
 const scene=gm&&snapshot?.gm?snapshot.scene:null;
 const tokens=snapshot&&snapshot.gm===gm?snapshot.tokens:[];
 const source=tokens.find(x=>x.id===observer),destination=tokens.find(x=>x.id===target);
 const savedAmbient=scene?.ambient;
 useEffect(()=>{setAmbientDraft(savedAmbient??"auto");},[savedAmbient]);
 const selectObserver=(id:string)=>{if(busy)return;setObserver(id);const item=tokens.find(x=>x.id===id);setDraft(item?{...item.profile}:null);editing.current=item?{id,profile:item.profile}:null;setStatus("");};
 const chooseMap=async()=>{const generation=epoch.current,room=OBR.room.id;try{const selection=await OBR.player.getSelection();if(generation===epoch.current&&room===OBR.room.id&&selection?.length===1)selectObserver(selection[0]);}catch{setStatus("error");}};
 const save=async(reset=false)=>{
  if(!gm||busy||!source||!draft||editing.current?.id!==source.id)return;
  const expected=editing.current.profile,valid=reset?null:parseVision(draft,system);
  if(!reset&&!valid){setStatus("error");return;}
  const generation=epoch.current,room=OBR.room.id,current=()=>roleRef.current&&generation===epoch.current&&room===OBR.room.id;
  setBusy(true);setStatus("");
  try{const ok=await writeVisionProfile(source.id,system,expected,valid,current);if(current()){setStatus(ok?"saved":"error");if(ok){const value=valid??defaultVision();setDraft(value);editing.current={id:source.id,profile:value};refreshRef.current();}}}
  catch{if(current())setStatus("error");}finally{setBusy(false);}
 };
 const saveAmbient=async()=>{
  if(!gm||busy||!scene)return;const generation=epoch.current,room=OBR.room.id,current=()=>roleRef.current&&generation===epoch.current&&room===OBR.room.id;
  setBusy(true);try{const ok=await writeRulesAmbient(ambientDraft,current);if(current()){setStatus(ok?"ambientSaved":"error");refreshRef.current();}}catch{if(current())setStatus("error");}finally{setBusy(false);}
 };
 const diagnosis=scene&&source&&destination&&source.id!==destination.id?diagnoseVision({system,profile:source.profile,observer:source.position,target:destination.position,magicalDarkness:magic,...scene}):null;
 const light=(value:string|null)=>value===null?tr("unknown"):t("environment.light."+value);
 const feet=diagnosis&&Number.isFinite(diagnosis.distance)&&scene&&scene.grid.dpi>0?convertGridToFeet(diagnosis.distance/scene.grid.dpi,parseGridScale(scene.grid.rawScale)):undefined;
 const patch=(p:Partial<VisionProfile>)=>setDraft(old=>old?{...old,...p}:null);
 return <section className="core-ws-surface core-ws-section">
  <h2>{tr("title")}</h2>
  {!gm?<><p>{tr("own")}</p>{!tokens.length&&<p>{tr("noOwn")}</p>}{tokens.map(token=><p key={token.id}><strong>{token.name}</strong> · {t("environment.sense."+token.profile.sense)}{system==="DND5E"&&token.profile.sense==="darkvision"?" · "+token.profile.range+" "+t("environment.lights."+token.profile.unit):""}{token.profile.blinded?" · "+tr("blind"):""}</p>)}</>:<>
   <p>{tr("help")}</p>
   {!scene?<p>{t("environment.render.noScene")}</p>:<>
    <label>{tr("ambient")} <select value={ambientDraft} onChange={e=>setAmbientDraft(e.target.value as RulesAmbient)}>{(["auto","bright","dim","dark"] as const).map(x=><option key={x} value={x}>{x==="auto"?tr(x):light(x)}</option>)}</select></label>
    <button type="button" disabled={busy} onClick={()=>void saveAmbient()}>{tr("ambientSave")}</button>
    <label>{tr("observer")} <select disabled={busy} value={source?.id??""} onChange={e=>selectObserver(e.target.value)}><option value="">{tr("choose")}</option>{tokens.map(x=><option key={x.id} value={x.id}>{x.name}{x.visible?"":" (MJ)"}</option>)}</select></label>
    <button type="button" disabled={busy} onClick={()=>void chooseMap()}>{tr("selected")}</button>
    {source&&draft&&<>
     {!source.configured&&<small>{tr("default")}</small>}
     <label>{t("environment.sense")} <select value={draft.sense} disabled={busy} onChange={e=>patch({sense:e.target.value as VisionProfile["sense"]})}>{sensesFor(system).map(x=><option key={x} value={x}>{t("environment.sense."+x)}</option>)}</select></label>
     {system==="DND5E"&&draft.sense==="darkvision"?<>
      <label>{t("environment.range")} <input type="number" min={0} max={5000} step={.5} value={Number.isFinite(draft.range)?draft.range:""} onChange={e=>patch({range:e.target.valueAsNumber})}/></label>
      <label>{tr("rangeUnit")} <select value={draft.unit} onChange={e=>patch({unit:e.target.value as VisionProfile["unit"]})}>{(["feet","meters","grid"] as const).map(x=><option key={x} value={x}>{t("environment.lights."+x)}</option>)}</select></label>
     </>:<small>{tr("unlimited")}</small>}
     <label><input type="checkbox" checked={draft.blinded} onChange={e=>patch({blinded:e.target.checked})}/> {tr("blind")}</label>
     <div style={{display:"flex",gap:6}}><button type="button" disabled={busy} onClick={()=>void save()}>{tr("save")}</button><button type="button" disabled={busy} onClick={()=>void save(true)}>{tr("reset")}</button></div>
     <label>{tr("target")} <select value={destination?.id===source.id?"":destination?.id??""} onChange={e=>setTarget(e.target.value)}><option value="">{tr("choose")}</option>{tokens.filter(x=>x.id!==source.id).map(x=><option key={x.id} value={x.id}>{x.name}{x.visible?"":" (MJ)"}</option>)}</select></label>
     <label><input type="checkbox" checked={magic} onChange={e=>setMagic(e.target.checked)}/> {tr("magic")}</label>
    </>}
    {diagnosis&&<div role="status"><dl>
     <dt>{tr("distance")}</dt><dd>{!Number.isFinite(diagnosis.distance)?tr("unknown"):feet===undefined?Math.round(diagnosis.distance)+" px":Math.round(feet*100)/100+" ft"}</dd>
     <dt>{tr("ambient")}</dt><dd>{light(diagnosis.ambient)}</dd>
     <dt>{tr("artificial")}</dt><dd>{light(diagnosis.artificial)}{diagnosis.skipped>0?" · "+tr("skipped")+": "+diagnosis.skipped:""}</dd>
     <dt>{tr("combined")}</dt><dd>{light(diagnosis.effective)}</dd>
     <dt>{tr("line")}</dt><dd>{tr(diagnosis.blocked===null?"unknown":diagnosis.blocked?"blocked":"open")}</dd>
     <dt>{t("environment.result")}</dt><dd><strong>{diagnosis.result?t("environment.result."+diagnosis.result.visibility)+" · "+t("environment."+diagnosis.result.render):tr("unknown")}</strong></dd>
    </dl>{diagnosis.ambient===null&&<p>{tr("ambientUnknown")}</p>}{diagnosis.rangeUnknown&&<p>{tr("rangeUnknown")}</p>}
    {diagnosis.result?.visibility==="concealed"&&system==="PF2E"&&<p>{tr("flat")}</p>}
    {diagnosis.result?.visibility==="obscured"&&system==="DND5E"&&<p>{tr("disadvantage")}</p>}
    </div>}
   </>}
  </>}
  {status&&<p role="status">{tr(status)}</p>}<p className="core-ws-muted">{tr("note")} {tr("public")}</p>
 </section>;
}
