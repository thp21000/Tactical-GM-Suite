import {useI18n} from "../../i18n";
import type {FlowPath} from "./fluidFlowModel";
import {widthGuide,widthHandles} from "./flowWidthEditorModel";
// Keep a stable view box when a width changes. This is a relative profile.
export function EnvironmentFlowWidthPreview({path}:{path:FlowPath}){
 const {t}=useI18n(),xs=path.p.filter((_,i)=>i%2===0),ys=path.p.filter((_,i)=>i%2===1);
 const w=Math.max(1,Math.max(...xs)-Math.min(...xs)),h=Math.max(1,Math.max(...ys)-Math.min(...ys)),base=Math.max(w,h)*.07,pad=base*3.4;
 const guide=widthGuide(path,base),vertices=Array.from({length:path.p.length/2},(_,i)=>({x:path.p[2*i],y:path.p[2*i+1]})),color="#61c6d9",size=Math.max(w,h)*.025;
 return <svg className="env-fluid-diagram" role="img" aria-label={t("environment.fx.flowWidthPreview")} viewBox={(Math.min(...xs)-pad)+" "+(Math.min(...ys)-pad)+" "+(w+2*pad)+" "+(h+2*pad)}>
  <polygon points={guide.outline.map(p=>p.x+","+p.y).join(" ")} fill={color} fillOpacity=".16" stroke={color} strokeOpacity=".7" strokeWidth={size*.25}/>
  <polyline points={path.p.join(" ")} fill="none" stroke={color} strokeWidth={size*.4} strokeLinejoin="round"/>
  {widthHandles(path,base).map(h=><g key={h.index+":"+h.side}><line x1={vertices[h.index].x} y1={vertices[h.index].y} x2={h.point.x} y2={h.point.y} stroke={color} strokeWidth={size*.18}/><circle cx={h.point.x} cy={h.point.y} r={size*.28} fill={color}/></g>)}
  {vertices.map((p,i)=><g key={i}><circle cx={p.x} cy={p.y} r={size*.45} fill="#ffffff"/><text x={p.x} y={p.y-size*.75} textAnchor="middle" fill="currentColor" fontSize={size*1.35}>{path.widths?.[i]??100}%</text></g>)}
 </svg>;
}
