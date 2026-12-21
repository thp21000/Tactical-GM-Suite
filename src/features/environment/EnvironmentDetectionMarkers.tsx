import {useState} from "react";
import {Eye,MapPin,UserRound,HelpCircle} from "lucide-react";
import {useI18n} from "../../i18n";
import type {DetectionBrief} from "./creatureDetectionModel";
import {layoutDetectionMarkers} from "./detectionMarkerModel";
export function EnvironmentDetectionMarkers({brief}:{brief:DetectionBrief}){
 const {t}=useI18n(),tr=(key:string)=>t("vision.transport."+key);
 const [selected,setSelected]=useState<number|null>(null);
 const layout=layoutDetectionMarkers(brief);
 if(!layout)return null;
 const {markers,extent,grid,presence}=layout;
 const active=markers.find(m=>m.number===selected);
 const name=(m:typeof markers[number])=>m.kind==="observed"?m.name:t("vision.detection.anonymousMarker");
 return <div className="env-item">
  <strong>{tr("diagram")}</strong><small>{tr("diagramHelp")}</small>
  {markers.length>0&&<>
   <svg viewBox="0 0 240 240" width="100%" role="img" aria-label={tr("diagram")} style={{maxHeight:280}}>
    <rect x="1" y="1" width="238" height="238" rx="9" fill="#222630" stroke="#626773"/>
    {grid.map(v=><g key={v} stroke="#454b56" strokeWidth=".7"><path d={"M"+v+" 26 V214 M26 "+v+" H214"}/></g>)}
    <path d="M120 18 V222 M18 120 H222" stroke="#808998" strokeDasharray="4 4"/>
    <text x="120" y="14" textAnchor="middle" fill="#bac4d3" fontSize="9">−Y</text>
    <text x="225" y="116" fill="#bac4d3" fontSize="9">+X</text>
    {markers.map(m=><g key={m.number}>
      {m.number===selected&&<circle cx={m.x} cy={m.y} r="13" fill="none" stroke="#fff" strokeWidth="2"/>}
      {m.kind==="hidden"?<rect x={m.x-8} y={m.y-8} width="16" height="16" rx="3" fill="#d5a653" stroke="#fff"/>:<circle cx={m.x} cy={m.y} r="8" fill="#70b68d" stroke="#fff"/>}
      <text x={m.x} y={m.y+3} textAnchor="middle" fontSize="8" fontWeight="bold" fill="#17212c">{m.number}</text>
    </g>)}
    <circle cx="120" cy="120" r="4" fill="#84aef1" stroke="#d8e6ff" strokeWidth="1.5"/>
    {active&&<circle cx={active.x} cy={active.y} r="12" stroke="#fff" strokeWidth="2" fill="none"/>}
    <path d="M26 226 H73 M26 223 V229 M73 223 V229" stroke="#bac4d3"/>
    <text x="80" y="229" fontSize="9" fill="#bac4d3">{extent/2} {t("environment.lights.grid")}</text>
   </svg>
   <div className="env-comparison-row"><UserRound size={15}/><span>{tr("you")}</span></div>
   <small>{t("vision.detection.briefAxes")}</small>
   {markers.map(m=><button type="button" className="env-comparison-row" key={m.number} aria-pressed={selected===m.number} onClick={()=>setSelected(old=>old===m.number?null:m.number)} style={{width:"100%",textAlign:"left"}}>
    {m.kind==="observed"?<Eye size={16}/>:<MapPin size={16}/>} <span>{m.number}. {name(m)} · X: {m.dx}, Y: {m.dy}</span>
   </button>)}
  </>}
  {presence&&<p><HelpCircle size={16}/> {t("vision.detection.presenceOnly")}</p>}
  {!presence&&!markers.length&&<p>{t("vision.detection.noInformation")}</p>}
 </div>;
}
