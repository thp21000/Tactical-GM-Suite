import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import {subscribeSceneReady,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {useEnvironmentDraft} from "./EnvironmentDraftGuard";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {mapPose,mapRelativeTransform,alignMapZone,setMapAnchor,syncAnchoredZone,anchoredZoneResult,type MapPose} from "./zoneMapAlignmentModel";
import {writeZones} from "./zoneSceneService";
import {parseZones,ZONE_SCENE_KEY,type EnvironmentZone} from "./zoneModel";
type Reference={pose:MapPose;name:string;original:EnvironmentZone;expected:EnvironmentZone};
export function EnvironmentMapAlignment({zone,disabled}:{zone:EnvironmentZone;disabled:boolean}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.mapAlignment."+key);
 const [maps,setMaps]=useState<{id:string;name:string}[]>([]),[chosen,setChosen]=useState(""),[reference,setReference]=useState<Reference|null>(null),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
 const epoch=useRef(0),locked=useRef(false),mounted=useRef(false);
 useEnvironmentDraft(false,busy);
 useEffect(()=>{
  mounted.current=true;
  const reset=()=>{epoch.current++;setMaps([]);setChosen("");setReference(null);setStatus("");};
  const offScene=subscribeSceneReady(reset),offPlayer=subscribePlayerChange(p=>{if(p.role!=="GM")reset();});
  return()=>{mounted.current=false;epoch.current++;offScene();offPlayer();};
 },[]);
 const run=async(work:(current:()=>boolean)=>Promise<void>)=>{
  if(locked.current||disabled)return;locked.current=true;setBusy(true);setStatus("");
  const life=epoch.current,room=OBR.room.id,current=()=>mounted.current&&life===epoch.current&&room===OBR.room.id;
  try{if(!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current())return;await work(current);}
  catch{if(current())setStatus("failed");}
  finally{locked.current=false;if(mounted.current)setBusy(false);}
 };
 const refresh=()=>void run(async current=>{
  const items=await OBR.scene.items.getItems(i=>i.type==="IMAGE"&&i.layer==="MAP"&&i.visible===true);if(!current())return;
  const list=items.filter(i=>mapPose(i)!==null).map(i=>({id:i.id,name:i.name||i.id.slice(0,8)}));
  setMaps(list);setChosen(old=>list.some(i=>i.id===old)?old:list[0]?.id??"");if(!list.length)setStatus("noMaps");
 });
 const capture=()=>void run(async current=>{
  const [items,meta]=await Promise.all([OBR.scene.items.getItems([chosen]),OBR.scene.getMetadata()]);
  if(!current())return;
  const item=items.find(i=>i.id===chosen),pose=mapPose(item),actual=parseZones(meta[ZONE_SCENE_KEY]).zones.find(z=>z.id===zone.id);
  if(!pose){setStatus("missing");return;}
  if(!actual||JSON.stringify(actual)!==JSON.stringify(zone)){setStatus("conflict");return;}
  setReference({pose,name:item?.name||chosen.slice(0,8),original:actual,expected:actual});setStatus("captured");
 });
 const apply=()=>{const ref=reference;if(!ref)return;void run(async current=>{
  const items=await OBR.scene.items.getItems([ref.pose.id]);if(!current())return;
  const pose=mapPose(items.find(i=>i.id===ref.pose.id));if(!pose){setStatus("missing");return;}
  if(!mapRelativeTransform(ref.pose,pose)){setStatus("unsupported");return;}
  let invalid=false;
  const next=await writeZones(current,old=>{
   if(!old.zones.some(z=>z.id===ref.expected.id&&JSON.stringify(z)===JSON.stringify(ref.expected)))return null;
   const result=alignMapZone(old,ref.original,ref.expected,ref.pose,pose);invalid=!result;return result;
  });
  if(!current())return;
  const updated=next?.zones.find(z=>z.id===zone.id);
  if(!updated){setStatus(invalid?"invalid":"conflict");return;}
  setReference({...ref,expected:updated});setStatus("applied");
 });};
 const anchor=zone.mapAnchor;
 const bind=()=>void run(async current=>{
  const [items,self]=await Promise.all([OBR.scene.items.getItems([chosen]),OBR.player.getId()]);
  if(!current())return;const pose=mapPose(items.find(i=>i.id===chosen));if(!pose){setStatus("missing");return;}
  const next=await writeZones(current,old=>setMapAnchor(old,zone,{pose,owner:self,auto:true}));
  if(current()){if(next){setReference(null);setStatus("bound");}else setStatus("conflict");}
 });
 const setAuto=(auto:boolean)=>void run(async current=>{
  if(!anchor)return;const self=await OBR.player.getId();if(!current())return;
  const next=await writeZones(current,old=>setMapAnchor(old,zone,{...anchor,owner:auto?self:anchor.owner,auto}));
  if(current())setStatus(next?auto?"bound":"paused":"conflict");
 });
 const detach=()=>void run(async current=>{
  const next=await writeZones(current,old=>setMapAnchor(old,zone,null));if(current())setStatus(next?"detached":"conflict");
 });
 const sync=()=>void run(async current=>{
  if(!anchor)return;const items=await OBR.scene.items.getItems([anchor.pose.id]);if(!current())return;
  const pose=mapPose(items.find(i=>i.id===anchor.pose.id)),result=anchoredZoneResult(zone,pose);
  if(result.status!=="pending"&&result.status!=="aligned"){setStatus(result.status);return;}
  const next=await writeZones(current,old=>syncAnchoredZone(old,zone,pose));
  if(current())setStatus(next?"applied":"conflict");
 });
 const stale=!!reference&&JSON.stringify(reference.expected)!==JSON.stringify(zone);
 return <EnvironmentDisclosure label={tr("anchorTitle")}>
  <p>{tr("anchorHelp")}</p>
  {anchor?<><p><strong>{tr(anchor.auto?"autoOn":"autoOff")}</strong> · {anchor.pose.id.slice(0,8)}</p><button type="button" disabled={disabled||busy} onClick={sync}>{tr("sync")}</button><button type="button" disabled={disabled||busy} onClick={()=>setAuto(!anchor.auto)}>{tr(anchor.auto?"pause":"resume")}</button>{anchor.auto&&<button type="button" disabled={disabled||busy} onClick={()=>setAuto(true)}>{tr("takeOver")}</button>}<button type="button" disabled={disabled||busy} onClick={()=>{if(window.confirm(tr("detachConfirm")))detach();}}>{tr("detach")}</button></>:<>
  <p>{tr("help")}</p>
  <button type="button" disabled={disabled||busy} onClick={refresh}>{tr("refresh")}</button>
  {maps.length>0&&<><label>{tr("map")} <select disabled={disabled||busy} value={chosen} onChange={e=>setChosen(e.target.value)}>{maps.map(i=><option key={i.id} value={i.id}>{i.name} · {i.id.slice(0,6)}</option>)}</select></label>
   <button type="button" disabled={disabled||busy||!chosen} onClick={capture}>{tr("capture")}</button><button type="button" disabled={disabled||busy||!chosen} onClick={()=>{if(window.confirm(tr("bindConfirm")))bind();}}>{tr("bind")}</button></>}
  {reference&&<><p><strong>{tr("reference")} : {reference.name}</strong></p>
   {stale&&<p role="status">{tr("conflict")}</p>}
   <button type="button" disabled={disabled||busy||stale} onClick={apply}>{tr("apply")}</button>
   <button type="button" disabled={busy} onClick={()=>{setReference(null);setStatus("");}}>{tr("clear")}</button></>}
  <small>{tr("note")}</small></>}
  {status&&<p role="status">{tr(status)}</p>}
  <small>{tr("anchorNote")}</small>
 </EnvironmentDisclosure>;
}
