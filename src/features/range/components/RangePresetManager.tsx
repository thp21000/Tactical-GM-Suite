import {useState,type FormEvent} from "react";
import {Plus,Trash2,ChevronDown,RotateCcw} from "lucide-react";
import {useI18n} from "../../../i18n";
import {useRememberedFlag} from "../../../shared/hooks/useRememberedUi";
import type {RangePreset,RangeDistanceUnit} from "../rangeTypes";
import {formatNumber,rangeUnits} from "../services/rangeUnits";
type Props={presets:RangePreset[];onAdd:(name:string,value:number,unit:RangeDistanceUnit)=>void;onRemove:(id:string)=>void;onReset:()=>void};
export function RangePresetManager({presets,onAdd,onRemove,onReset}:Props){
 const {t,language}=useI18n();const tr=(key:string)=>t("range."+key);
 const [open,setOpen]=useRememberedFlag("range/presets-open",false);
 const [name,setName]=useState(""),[value,setValue]=useState("6"),[unit,setUnit]=useState<RangeDistanceUnit>("grid"),[confirm,setConfirm]=useState(false);
 const n=Number(value),valid=!!name.trim()&&!!value.trim()&&Number.isFinite(n)&&n>=0;
 function submit(e:FormEvent){e.preventDefault();if(!valid)return;onAdd(name,n,unit);setName("");}
 return <section className="core-ws-surface">
   <button className="range-disclosure" type="button" aria-expanded={open} onClick={()=>{setOpen(v=>!v);setConfirm(false);}}><strong>{tr("managePresets")} ({presets.length})</strong><ChevronDown size={16} style={{transform:open?"none":"rotate(-90deg)"}}/></button>
   {open?<><form className="range-preset-new" onSubmit={submit}><label className="range-field">{tr("name")}<input value={name} onChange={e=>setName(e.target.value)} maxLength={100} required/></label><div className="range-fields"><label className="range-field">{tr("rangeValue")}<input type="number" min="0" step="any" value={value} onChange={e=>setValue(e.target.value)} required/></label><label className="range-field">{tr("unitLabel")}<select value={unit} onChange={e=>setUnit(e.target.value as RangeDistanceUnit)}>{rangeUnits.map(u=><option key={u} value={u}>{tr("unit."+u)}</option>)}</select></label></div><button type="submit" className="range-primary" disabled={!valid}><Plus size={14}/>{tr("addPreset")}</button></form>
   {presets.map(p=><div className="range-preset-row" key={p.id}><strong>{p.isDefault?tr("preset."+p.id):p.name}</strong><span>{formatNumber(p.value,language)} {tr("unitShort."+p.unit)}</span>{p.isDefault?<small>{tr("defaultPreset")}</small>:<button className="range-icon" type="button" aria-label={tr("removePreset")+" "+p.name} onClick={()=>onRemove(p.id)}><Trash2 size={14}/></button>}</div>)}
   {confirm?<div className="range-confirm"><p>{tr("resetConfirm")}</p><button className="core-ws-danger" type="button" onClick={()=>{onReset();setConfirm(false);}}>{tr("confirm")}</button><button type="button" onClick={()=>setConfirm(false)}>{tr("cancel")}</button></div>:<button type="button" onClick={()=>setConfirm(true)}><RotateCcw size={14}/>{tr("resetPresets")}</button>}</>:null}
 </section>;
}
