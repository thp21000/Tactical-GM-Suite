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
export function AngleDiagram({angle=360,offset=0,ratio=1,color="currentColor",fxRatio,fxColor="#f4a8ff",lineRatio,areaKind,areaRatio}:{angle?:number;offset?:number;ratio?:number;color?:string;fxRatio?:number;fxColor?:string;lineRatio?:number;areaKind?:"hearth"|"windowBeam";areaRatio?:number}){
 const a=Number.isFinite(angle)?Math.max(0,Math.min(360,angle)):360;
 const o=Number.isFinite(offset)?offset:0;
 const r=Number.isFinite(ratio)?Math.max(0,Math.min(1,ratio)):0;
 const fx=typeof fxRatio==="number"&&Number.isFinite(fxRatio)?Math.max(0,Math.min(1,fxRatio)):0;
 const line=typeof lineRatio==="number"&&Number.isFinite(lineRatio)&&lineRatio>0?Math.min(500,lineRatio):0;
 if(line){const radius=50/(1+line/2),half=radius*line/2;const capsule=(d:number)=>({x:60-d,y:60-half-d,width:2*d,height:2*(half+d),rx:d});return <svg className="env-angle-diagram" viewBox="0 0 120 120" aria-hidden="true"><g transform={"rotate("+o+" 60 60)"}><rect {...capsule(radius)} fill={color} fillOpacity=".15" stroke={color}/>{r>0&&<rect {...capsule(radius*r)} fill={color} fillOpacity=".3"/>}{fx>0&&<rect {...capsule(radius*fx)} fill="none" stroke={fxColor} strokeDasharray="3 3" strokeWidth="2"/>}<line x1="60" y1={60-half} x2="60" y2={60+half} stroke={color} strokeWidth="3" strokeLinecap="round"/></g></svg>;}
 const area=typeof areaRatio==="number"&&Number.isFinite(areaRatio)&&areaRatio>0?Math.min(500,areaRatio):0;
 if(area&&areaKind){const radius=50/(1+area/2),half=radius*area/2;const outline=(d:number)=>"M "+(60-half-d)+" 60 Q "+(60-half-d)+" "+(60-d)+" "+(60-half)+" "+(60-d)+" H "+(60+half)+" Q "+(60+half+d)+" "+(60-d)+" "+(60+half+d)+" 60 Z";return <svg className="env-angle-diagram" viewBox="0 0 120 120" aria-hidden="true"><g transform={"rotate("+o+" 60 60)"}>{areaKind==="hearth"?<><circle cx="60" cy="60" r={half+radius} fill={color} fillOpacity=".15" stroke={color}/><circle cx="60" cy="60" r={half+radius*r} fill={color} fillOpacity=".3"/>{fx>0&&<circle cx="60" cy="60" r={half+radius*fx} fill="none" stroke={fxColor} strokeDasharray="3 3"/>}<circle cx="60" cy="60" r={half} fill={color} fillOpacity=".8" stroke={color}/></>:<><path d={outline(radius)} fill={color} fillOpacity=".15" stroke={color}/>{r>0&&<path d={outline(radius*r)} fill={color} fillOpacity=".3"/>}{fx>0&&<path d={outline(radius*fx)} fill="none" stroke={fxColor} strokeDasharray="3 3"/>}<line x1={60-half} y1="60" x2={60+half} y2="60" stroke={color} strokeWidth="3" strokeLinecap="round"/></>}</g></svg>;}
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
