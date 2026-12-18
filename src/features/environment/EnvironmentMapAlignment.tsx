import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import {subscribeSceneReady,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {useEnvironmentDraft} from "./EnvironmentDraftGuard";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {mapPose,mapRelativeTransform,alignMapZone,type MapPose} from "./zoneMapAlignmentModel";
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
 const stale=!!reference&&JSON.stringify(reference.expected)!==JSON.stringify(zone);
 return <EnvironmentDisclosure label={tr("title")}>
  <p>{tr("help")}</p>
  <button type="button" disabled={disabled||busy} onClick={refresh}>{tr("refresh")}</button>
  {maps.length>0&&<><label>{tr("map")} <select disabled={disabled||busy} value={chosen} onChange={e=>setChosen(e.target.value)}>{maps.map(i=><option key={i.id} value={i.id}>{i.name} · {i.id.slice(0,6)}</option>)}</select></label>
   <button type="button" disabled={disabled||busy||!chosen} onClick={capture}>{tr("capture")}</button></>}
  {reference&&<><p><strong>{tr("reference")} : {reference.name}</strong></p>
   {stale&&<p role="status">{tr("conflict")}</p>}
   <button type="button" disabled={disabled||busy||stale} onClick={apply}>{tr("apply")}</button>
   <button type="button" disabled={busy} onClick={()=>{setReference(null);setStatus("");}}>{tr("clear")}</button></>}
  {status&&<p role="status">{tr(status)}</p>}
  <small>{tr("note")}</small>
 </EnvironmentDisclosure>;
}
