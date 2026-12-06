import {useAppPreferences} from "../../../core/preferences/AppPreferencesProvider";
import {useEffect,useState,type FormEvent} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {Plus,Trash2,Pencil,X} from "lucide-react";
import {useI18n} from "../../../i18n";
import {useObrReady} from "../../../shared/hooks/useObrReady";
import {useObrTheme} from "../../../shared/hooks/useObrTheme";
import {readReachLibrary,subscribeReachLibrary,mutateReachLibrary,REACH_LIBRARY_MODAL} from "../services/reachLibraryStorage";
import {reachObjectLabel,normalizeDndReach,type DndReach,type ReachCategory,type ReachObject} from "../services/reachModel";
import "../../../shared/styles/coreWorkspace.css";
import "../rangeWorkspace.css";
type Edit={categoryId:string;id:string;name:string;contact:boolean;meters:string;description:string;kind:DndReach["kind"];normalFeet:string;longFeet:string};
export function ReachLibraryApp(){
 const {gameSystem:system}=useAppPreferences();const dnd=system==="DND5E";
 const obr=useObrReady();useObrTheme(obr);
 const {t,language}=useI18n(),tr=(key:string)=>t("range."+key);
 const [categories,setCategories]=useState<ReachCategory[]>([]),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [catName,setCatName]=useState(""),[catEdit,setCatEdit]=useState<string|null>(null),[rename,setRename]=useState("");
 const [edit,setEdit]=useState<Edit|null>(null),[confirm,setConfirm]=useState<{categoryId:string;objectId?:string}|null>(null);
 useEffect(()=>{
  if(!obr.isReady)return;
  setReady(false);setCategories([]);setEdit(null);setConfirm(null);
  let active=true,changed=false,off:undefined|(()=>void);
  void OBR.player.getRole().then(async role=>{
   if(!active)return;
   if(role!=="GM"){setError(tr("readOnly"));return;}
   off=subscribeReachLibrary(next=>{changed=true;if(active){setCategories(next);setReady(true);setError("");}},system,e=>{if(active){setReady(false);setCategories([]);setError(tr("libraryError")+" "+String(e));}});
   const list=await readReachLibrary(system);if(active){if(!changed)setCategories(list);setReady(true);}
  }).catch(e=>{if(active){setReady(false);setError(tr("libraryError")+" "+String(e));}});
  const offRole=OBR.player.onChange(player=>{if(player.role!=="GM"){active=false;off?.();setCategories([]);setReady(false);setError(tr("readOnly"));}});
  return()=>{active=false;off?.();offRole();};
 },[obr.isReady,system]);
 async function save(fn:(old:ReachCategory[])=>ReachCategory[],done?:()=>void){
  if(busy||!ready)return;setBusy(true);setError("");
  try{const next=await mutateReachLibrary(fn,system);setCategories(next);done?.();}catch(e){setError(String(e));}finally{setBusy(false);}
 }
 function addCategory(e:FormEvent){e.preventDefault();const name=catName.trim();if(name)void save(old=>[...old,{id:crypto.randomUUID(),name,objects:[]}],()=>setCatName(""));}
 function editObject(categoryId:string,obj?:ReachObject){setEdit({categoryId,id:obj?.id??crypto.randomUUID(),name:obj?.name??"",contact:obj?.meters==="contact",meters:typeof obj?.meters==="number"?String(obj.meters):"1.5",description:obj?.description??"",kind:obj?.dnd?.kind??"melee",normalFeet:String(obj?.dnd?.normalFeet??5),longFeet:String(obj?.dnd?.longFeet??60)});}
 function submitObject(e:FormEvent){
  e.preventDefault();if(!edit)return;
  const rule=dnd?normalizeDndReach({kind:edit.kind,normalFeet:Number(edit.normalFeet),longFeet:Number(edit.longFeet)}):undefined;
  if(dnd&&!rule){setError(tr("invalidDndRange"));return;}
  const meters=rule?rule.normalFeet*0.3048:edit.contact?"contact":Number(edit.meters.replace(",","."));
  if(!edit.name.trim()||typeof meters==="number"&&(!Number.isFinite(meters)||meters<=0||meters>100000))return;
  const item:ReachObject={id:edit.id,name:edit.name.trim(),meters,description:edit.description,...(rule?{dnd:rule}:{})};
  void save(old=>old.map(c=>c.id!==edit.categoryId?c:{...c,objects:c.objects.some(o=>o.id===item.id)?c.objects.map(o=>o.id===item.id?item:o):[...c.objects,item]}),()=>setEdit(null));
 }
 return <div className="app-shell reach-library-shell"><main className="core-ws range-ws reach-library">
  <header className="core-ws-heading"><div><h1>{tr("reachLibrary")}</h1><p>{tr("libraryHelp")}</p><p>{tr("libraryLocalHelp")}</p></div><button className="range-icon" type="button" aria-label={tr("closeLibrary")} onClick={()=>void OBR.modal.close(REACH_LIBRARY_MODAL)}><X size={18}/></button></header>
  {error?<p role="alert" className="core-ws-error">{error}</p>:null}
  {!ready?<p>{tr("loading")}</p>:<>
   <form className="core-ws-surface" onSubmit={addCategory}><label className="range-field">{tr("categoryName")}<input value={catName} maxLength={100} onChange={e=>setCatName(e.target.value)} required/></label><button className="range-primary" type="submit" disabled={busy||!catName.trim()}><Plus size={14}/>{tr("addCategory")}</button></form>
   {categories.map(c=><section className="core-ws-surface" key={c.id}>
    <div className="range-section-head"><h2>{c.name} ({c.objects.length})</h2><button className="range-icon" type="button" aria-label={tr("renameCategory")} disabled={busy} onClick={()=>{setCatEdit(c.id);setRename(c.name);}}><Pencil size={14}/></button><button className="range-icon" type="button" aria-label={tr("removeCategory")} disabled={busy} onClick={()=>setConfirm({categoryId:c.id})}><Trash2 size={14}/></button></div>
    {catEdit===c.id?<form className="range-fields" onSubmit={e=>{e.preventDefault();if(rename.trim())void save(old=>old.map(x=>x.id===c.id?{...x,name:rename.trim()}:x),()=>setCatEdit(null));}}><label className="range-field">{tr("categoryName")}<input value={rename} maxLength={100} onChange={e=>setRename(e.target.value)} required/></label><button type="submit" disabled={busy||!rename.trim()}>{tr("confirm")}</button><button type="button" onClick={()=>setCatEdit(null)}>{tr("cancel")}</button></form>:null}
    {c.objects.map(o=><div className="reach-object" key={o.id}><div className="reach-object-header"><div><strong>{o.name}</strong><small>{reachObjectLabel(o,system,language,tr("contact"))}</small></div><button className="range-icon" type="button" disabled={busy} aria-label={tr("editObject")+" "+o.name} onClick={()=>editObject(c.id,o)}><Pencil size={14}/></button><button className="range-icon" type="button" disabled={busy} aria-label={tr("removeObject")+" "+o.name} onClick={()=>setConfirm({categoryId:c.id,objectId:o.id})}><Trash2 size={14}/></button></div>{o.description?<p className="reach-description">{o.description}</p>:null}</div>)}
    <button type="button" className="range-primary" disabled={busy} onClick={()=>editObject(c.id)}><Plus size={14}/>{tr("newObject")}</button>
    {edit?.categoryId===c.id?<form className="reach-edit" onSubmit={submitObject}><label className="range-field">{tr("name")}<input value={edit.name} maxLength={100} required onChange={e=>setEdit({...edit,name:e.target.value})}/></label>{dnd?<><label className="range-field">{tr("attackType")}<select value={edit.kind} onChange={e=>setEdit({...edit,kind:e.target.value as DndReach["kind"]})}>{(["melee","ranged","single"] as const).map(kind=><option key={kind} value={kind}>{tr("attackType."+kind)}</option>)}</select></label><label className="range-field">{tr("normalFeet")}<input type="number" step="any" min="0.000001" max="100000" required value={edit.normalFeet} onChange={e=>setEdit({...edit,normalFeet:e.target.value})}/></label>{edit.kind==="ranged"?<label className="range-field">{tr("longFeet")}<input type="number" step="any" min={Number(edit.normalFeet)||1} max="100000" required value={edit.longFeet} onChange={e=>setEdit({...edit,longFeet:e.target.value})}/></label>:null}</>:<><label className="range-field">{tr("rangeValue")}<select value={edit.contact?"contact":"meters"} onChange={e=>setEdit({...edit,contact:e.target.value==="contact"})}><option value="meters">{tr("unit.meters")}</option><option value="contact">{tr("contact")}</option></select></label>{!edit.contact?<label className="range-field">{tr("rangeMeters")}<input type="number" step="any" min="0.000001" max="100000" required value={edit.meters} onChange={e=>setEdit({...edit,meters:e.target.value})}/></label>:null}</>}<label className="range-field">{tr("description")}<textarea rows={3} maxLength={2000} value={edit.description} onChange={e=>setEdit({...edit,description:e.target.value})}/></label><div className="range-toggle-row"><button className="range-primary" type="submit" disabled={busy}>{tr("confirm")}</button><button type="button" onClick={()=>setEdit(null)}>{tr("cancel")}</button></div></form>:null}
    {confirm?.categoryId===c.id?<div className="range-confirm"><p>{tr("libraryDeleteConfirm")}</p><button className="core-ws-danger" type="button" disabled={busy} onClick={()=>void save(old=>confirm.objectId?old.map(x=>x.id===c.id?{...x,objects:x.objects.filter(o=>o.id!==confirm.objectId)}:x):old.filter(x=>x.id!==c.id),()=>{setConfirm(null);if(edit?.categoryId===c.id)setEdit(null);})}>{tr("confirm")}</button><button type="button" onClick={()=>setConfirm(null)}>{tr("cancel")}</button></div>:null}
   </section>)}
  </>}
 </main></div>;
}
