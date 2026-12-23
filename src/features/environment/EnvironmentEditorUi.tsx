import type {ReactNode} from "react";
import {SectionTabs} from "../../shared/components/SectionTabs";
import {useI18n} from "../../i18n";
import {ArrowLeft,Save} from "lucide-react";
export function EditorTabs<T extends string>({items,value,onChange}:{items:readonly T[];value:T;onChange:(value:T)=>void}){
 const {t}=useI18n();
 return <SectionTabs<T> className="env-editor-tabs" label={t("environment.editor.sections")} value={value} items={items.map(id=>({id,label:t("environment.editor."+id)}))} onChange={onChange}/>;
}
export function EditorGroup({show,children}:{show:boolean;children:ReactNode}){
 return <div className="env-editor-group" hidden={!show}>{children}</div>;
}
export function EditorActions({busy,onSave,onCancel}:{busy:boolean;onSave:()=>void;onCancel:()=>void}){
 const {t}=useI18n();
 return <div className="env-editor-actions"><button type="button" disabled={busy} onClick={onCancel}><ArrowLeft size={15}/>{t("environment.editor.back")}</button><button type="button" className="env-primary" disabled={busy} onClick={onSave}><Save size={15}/>{t("environment.editor.save")}</button></div>;
}
export function AngleDiagram({angle=360,offset=0,ratio=1,color="currentColor",fxRatio,fxColor="#f4a8ff"}:{angle?:number;offset?:number;ratio?:number;color?:string;fxRatio?:number;fxColor?:string}){
 const a=Number.isFinite(angle)?Math.max(0,Math.min(360,angle)):360;
 const o=Number.isFinite(offset)?offset:0;
 const r=Number.isFinite(ratio)?Math.max(0,Math.min(1,ratio)):0;
 const fx=typeof fxRatio==="number"&&Number.isFinite(fxRatio)?Math.max(0,Math.min(1,fxRatio)):0;
 const sector=(radius:number)=>{
  const point=(v:number)=>[60+radius*Math.sin(v*Math.PI/180),60-radius*Math.cos(v*Math.PI/180)];
  const [x1,y1]=point(o-a/2),[x2,y2]=point(o+a/2);
  return "M 60 60 L "+x1+" "+y1+" A "+radius+" "+radius+" 0 "+(a>180?1:0)+" 1 "+x2+" "+y2+" Z";
 };
 return <svg className="env-angle-diagram" viewBox="0 0 120 120" aria-hidden="true">
  <circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" opacity=".22" strokeDasharray="3 4"/>
  {a>=359.999?<circle cx="60" cy="60" r="50" fill={color} fillOpacity=".15" stroke={color}/>:<path d={sector(50)} fill={color} fillOpacity=".15" stroke={color}/>}
  {r>0&&(a>=359.999?<circle cx="60" cy="60" r={50*r} fill={color} fillOpacity=".3"/>:<path d={sector(50*r)} fill={color} fillOpacity=".3"/>)}
  {fx>0&&(a>=359.999?<circle cx="60" cy="60" r={50*fx} fill="none" stroke={fxColor} strokeWidth="2" strokeDasharray="3 3"/>:<path d={sector(50*fx)} fill="none" stroke={fxColor} strokeWidth="2" strokeDasharray="3 3"/>)}
  <circle cx="60" cy="60" r="4" fill="currentColor"/>
  <path d="M56 11 L60 5 L64 11" fill="none" stroke="currentColor" strokeLinecap="round"/>
 </svg>;
}
