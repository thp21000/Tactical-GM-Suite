import {EnvironmentSmokeMigration} from "./EnvironmentSmokeMigration";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {architectureElevationKey,parseEditElevation,elevationOf,VISION_ELEVATIONS} from "./architectureElevationModel";
import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {BrickWall,Minus,Route,Square,DoorClosed,AppWindow,EyeOff,Trash2,Pencil,Scissors,DoorOpen,Spline,ArrowLeftRight} from "lucide-react";
import {useI18n} from "../../i18n";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribeSceneReady,subscribeSceneMetadata,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {ARCHITECTURE_KEY,ARCHITECTURE_TOOL,parseArchitecture,patchWallPath,architectureSegments,obstacleSight,SIGHT_DIRECTIONS,MAX_WALL_PATHS,architectureCapacity,type SightDirection,type ArchitectureScene,type WallPath} from "./architectureModel";
import {NATIVE_WALL_STATUS,type NativeArchitectureStatus} from "./nativeArchitectureModel";
import {reverseObstacle,replaceObstacle} from "./architectureEditModel";
import {writeArchitecture} from "./architectureService";
import {useEnvironmentDraft} from "./EnvironmentDraftGuard";
const toolGroups=[{key:"draw",tools:[["line",Minus],["path",Route],["polygon",Square],["curve",Spline]]},{key:"openings",tools:[["door",DoorClosed],["window",AppWindow],["cut",Scissors],["cutWindow",AppWindow]]},{key:"modify",tools:[["edit",Pencil],["operate",DoorOpen],["play",EyeOff]]}] as const;
export function EnvironmentArchitecturePanel({obr}:{obr:ObrReadyState}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.architecture."+key);
 const [state,setState]=useState<ArchitectureScene|null>(null),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),[selected,setSelected]=useState("");
 const [floor,setFloor]=useState(0);
 const [nativeStatus,setNativeStatus]=useState<{status:NativeArchitectureStatus;count:number}|null>(null);
 const generation=useRef(0),lock=useRef(false);
 useEnvironmentDraft(false,busy);
 useEffect(()=>{
  if(!obr.isAvailable||!obr.isReady)return;
  let live=true,rev=0;
  const refresh=async()=>{
   const ticket=++rev,scene=generation.current,room=OBR.room.id,current=()=>live&&ticket===rev&&scene===generation.current&&room===OBR.room.id;
   try{if(!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current()){if(current())setState(null);return;}
    const meta=await OBR.scene.getMetadata();if(!current())return;
    const value=parseArchitecture(meta[ARCHITECTURE_KEY]);setState(value);if(!value)setStatus("invalid");
   }catch{if(current()){setState(null);setStatus("error");}}
  };
  const syncFloor=()=>{try{setFloor(parseEditElevation(localStorage.getItem(architectureElevationKey(OBR.room.id))));}catch{setFloor(0);}};
  const reset=()=>{generation.current++;syncFloor();setNativeStatus(null);setState(null);setSelected("");setStatus("");void refresh();};
  let seen="";
  const offs=[subscribeSceneReady(reset),subscribePlayerChange(reset),subscribeSceneMetadata(meta=>{const next=JSON.stringify(meta[ARCHITECTURE_KEY]??null);if(next!==seen){seen=next;void refresh();}})];
  const syncStatus=()=>{try{const x=JSON.parse(localStorage.getItem(NATIVE_WALL_STATUS)??"null");setNativeStatus(x?.room===OBR.room.id&&typeof x.status==="string"&&Number.isInteger(x.count)?x:null);}catch{setNativeStatus(null);}};
  const onStorage=(e:StorageEvent)=>{if(e.key===null||e.key===NATIVE_WALL_STATUS)syncStatus();if(e.key===null||e.key===architectureElevationKey(OBR.room.id)){syncFloor();setSelected("");}};window.addEventListener("storage",onStorage);syncStatus();syncFloor();
  void refresh();return()=>{live=false;generation.current++;offs.forEach(off=>off());window.removeEventListener("storage",onStorage);};
 },[obr.isAvailable,obr.isReady]);
 const run=async(action:(current:()=>boolean)=>Promise<void>)=>{
  if(lock.current||!state)return;lock.current=true;setBusy(true);setStatus("");
  const scene=generation.current,room=OBR.room.id,current=()=>scene===generation.current&&room===OBR.room.id;
  try{if(await OBR.player.getRole()!=="GM"||!current())return;await action(current);}catch{if(current())setStatus("error");}finally{lock.current=false;setBusy(false);}
 };
 const activate=(mode:string)=>void run(async current=>{
  if(await OBR.tool.getActiveTool()!==ARCHITECTURE_TOOL){if(!current())return;await OBR.tool.activateTool(ARCHITECTURE_TOOL);}
  if(current())await OBR.tool.activateMode(ARCHITECTURE_TOOL,ARCHITECTURE_TOOL+"/"+mode);
 });
 const mutate=(change:(old:ArchitectureScene)=>ArchitectureScene|null)=>void run(async current=>{
  const next=await writeArchitecture(current,change);if(current()){if(next)setState(next);setStatus(next?"saved":"invalid");}
 });
 const edit=(path:WallPath,patch:Parameters<typeof patchWallPath>[2])=>mutate(old=>JSON.stringify(old.paths.find(p=>p.id===path.id))===JSON.stringify(path)?patchWallPath(old,path.id,patch):null);
 const visiblePaths=state?.paths.filter(p=>elevationOf(p)===floor)??[];
 const chosen=visiblePaths.find(p=>p.id===selected);
 const chooseFloor=(n:number)=>{try{localStorage.setItem(architectureElevationKey(OBR.room.id),String(n));setFloor(n);setSelected("");}catch{setStatus("error");}};
 return <section className="core-ws-surface core-ws-section"><h2><BrickWall size={16}/>{tr("title")}</h2><p>{t("vision.ui.architectureHelp")}</p>
  {!state?<p role="status">{tr(status||"noScene")}</p>:<>
   <small role="status">{tr(state.native?"nativeEnabled":"nativeDisabled")} · {tr("native."+(nativeStatus?.status??"unknown"))} — {t("vision.ui.sceneControls")}</small>
   <div className="env-item"><strong>{tr("movementCollisionTitle")}</strong><label><input type="checkbox" checked={state.collisions!==false} disabled={busy} onChange={e=>{const enabled=e.target.checked;if(!enabled&&!window.confirm(tr("movementCollisionConfirm")))return;mutate(old=>{const {collisions:_,...rest}=old;return enabled?rest:{...rest,collisions:false};});}}/>{tr("movementCollisionEnabled")}</label><small>{tr(state.collisions===false?"movementCollisionSuspended":"movementCollisionHelp")}</small></div>
   <div className="env-item"><label>{tr("editElevation")} <select value={floor} disabled={busy} onChange={e=>chooseFloor(Number(e.target.value))}>{VISION_ELEVATIONS.map(n=><option key={n} value={n}>{n===0?tr("ground"):n}</option>)}</select></label><small>{tr("elevationHelp")}</small></div>
   {toolGroups.map(group=><div key={group.key} className="env-item"><strong>{t("vision.ui.tools."+group.key)}</strong><div className="env-preset-grid">{group.tools.map(([mode,Icon])=><button type="button" key={mode} disabled={busy} onClick={()=>activate(mode)}><Icon size={20}/>{tr(mode)}</button>)}</div></div>)}
   <EnvironmentDisclosure label={t("vision.ui.drawingHelp")}><small>{tr("twoClicks")} {tr("pathHelp")} {tr("curveHelp")} {tr("editHelp")} {tr("cutHelp")} {tr("cutWindowHelp")}</small></EnvironmentDisclosure>
   <EnvironmentSmokeMigration/>
   <small>{t("environment.migration.capacityBytes")} : {architectureCapacity(state).bytes}/{architectureCapacity(state).maxBytes} B · {t("environment.migration."+architectureCapacity(state).format)}</small>
   <p>{visiblePaths.length} {tr("floorObstacles")} · {state.paths.length}/{MAX_WALL_PATHS} · {architectureSegments({...state,paths:visiblePaths}).length} {tr("segments")}</p>
   <label>{tr("choose")}<select value={selected} disabled={busy} onChange={e=>setSelected(e.target.value)}><option value="">{tr("choose")}</option>{visiblePaths.map(p=><option key={p.id} value={p.id}>{p.name} · {tr(p.kind)}</option>)}</select></label>
   {chosen&&<div className="env-item"><strong>{chosen.name}</strong><small>{chosen.points.length} {tr("points")}</small>
    <label>{tr("obstacleElevation")} <select disabled={busy} value={elevationOf(chosen)} onChange={e=>edit(chosen,{elevation:Number(e.target.value)})}>{VISION_ELEVATIONS.map(n=><option key={n} value={n}>{n===0?tr("ground"):n}</option>)}</select></label>
    <button type="button" disabled={busy} onClick={()=>{const name=window.prompt(tr("name"),chosen.name)?.trim();if(name&&name.length<=80)edit(chosen,{name});}}>{tr("rename")}</button>
    <label><input type="checkbox" checked={chosen.enabled} disabled={busy} onChange={e=>edit(chosen,{enabled:e.target.checked})}/>{tr("enabled")}</label>
    <label><input type="checkbox" checked={chosen.collision} disabled={busy} onChange={e=>edit(chosen,{collision:e.target.checked})}/>{tr("collision")}</label>
    <label>{tr("sightDirection")}<select disabled={busy||chosen.open} value={obstacleSight(chosen)} onChange={e=>{const sight=e.target.value as SightDirection;edit(chosen,{sight,oneSided:sight==="forward"||sight==="reverse"});}}>{SIGHT_DIRECTIONS.map(sight=><option key={sight} value={sight}>{tr("sight."+sight)}</option>)}</select></label>
    <small>{tr("sightDirectionHelp")}</small>
    {(obstacleSight(chosen)==="forward"||obstacleSight(chosen)==="reverse")&&<button type="button" disabled={busy} onClick={()=>{const next=reverseObstacle(chosen);if(next)mutate(old=>replaceObstacle(old,chosen,[next]));}}><ArrowLeftRight size={14}/>{tr("reverse")}</button>}
    {chosen.kind==="window"&&<small>{tr("windowPassageHelp")}</small>}
    {chosen.kind!=="wall"&&<>{chosen.kind==="door"&&<label><input type="checkbox" checked={chosen.playerRequest===true} disabled={busy} onChange={e=>edit(chosen,{playerRequest:e.target.checked?true:undefined})}/>{tr("allowPlayerRequest")}</label>}<div className="core-ws-actions"><button type="button" disabled={busy||chosen.locked} onClick={()=>edit(chosen,{open:!chosen.open})}>{tr(chosen.open?"closeOpening":"openOpening")}</button><button type="button" disabled={busy||chosen.open} onClick={()=>edit(chosen,{locked:!chosen.locked})}>{tr(chosen.locked?"unlockOpening":"lockOpening")}</button></div></>}
    <button type="button" className="core-ws-danger" disabled={busy} onClick={()=>{if(window.confirm(tr("confirmDelete")))mutate(old=>JSON.stringify(old.paths.find(p=>p.id===chosen.id))===JSON.stringify(chosen)?{...old,paths:old.paths.filter(p=>p.id!==chosen.id)}:null);}}><Trash2 size={14}/>{tr("delete")}</button>
   </div>}
   {status&&<p role="status">{tr(status)}</p>}
  </>}
 </section>;
}
