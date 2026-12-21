import {Eye,MapPin,HelpCircle,Trash2} from "lucide-react";
import {useI18n} from "../../i18n";
import {useMemo,useState} from "react";
import {activeDetectionRecords,projectDetection,type DetectionRecord,type DetectionPreviewTarget} from "./creatureDetectionModel";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
// A sanitized schematic preview. Deliberately never sends data to other
// clients, never renders the real map, and never modifies a shared token.
export function EnvironmentDetectionPreview({observerId,targets,records,busy,ready,error,onClear}:{observerId:string;targets:readonly DetectionPreviewTarget[];records:readonly DetectionRecord[];busy:boolean;ready:boolean;error:boolean;onClear:()=>void}){
 const {t}=useI18n(),tr=(key:string)=>t("vision.detection."+key),[open,setOpen]=useState(false);
 const projection=useMemo(()=>open?projectDetection(records,observerId,targets):null,[open,records,observerId,targets]);
 const active=activeDetectionRecords(records,new Set(targets.map(t=>t.id)));
 const observer=targets.find(t=>t.id===observerId&&t.visible&&!t.hidden);
 const origin=observer?.position;
 const markers=projection?.markers??[];
 const extent=origin?Math.max(1,...markers.map(m=>Math.max(Math.abs(m.position.x-origin.x),Math.abs(m.position.y-origin.y)))):1;
 return <section className="env-item">
  <strong>{tr("storageTitle")}</strong><p role="status">{tr(error?"storageError":ready?"storageReady":"storageLoading")} · {active.length} {tr("sceneRecords")}</p>
  <button type="button" disabled={!ready||busy||!active.length} onClick={()=>{if(window.confirm(tr("clearSceneConfirm")))onClear();}}><Trash2 size={15}/>{tr("clearScene")}</button>
  <EnvironmentDisclosure label={tr("previewTitle")}>
   <small>{tr("previewHelp")}</small>
   <label><input type="checkbox" checked={open} onChange={e=>setOpen(e.target.checked)}/>{tr("previewToggle")}</label>
   {open&&projection&&<>
    {origin&&Number.isFinite(origin.x)&&Number.isFinite(origin.y)&&<svg viewBox="0 0 240 180" width="100%" role="img" aria-label={tr("previewTitle")}>
     <rect x="1" y="1" width="238" height="178" rx="8" fill="#222630" stroke="#626773"/>
     <path d="M120 10 V170 M10 90 H230" stroke="#565b66" strokeDasharray="4 4"/>
     <circle cx="120" cy="90" r="7" fill="#84aef1" stroke="#d8e6ff"/>
     {markers.map((m,i)=>{const x=120+(m.position.x-origin.x)*75/extent,y=90+(m.position.y-origin.y)*75/extent;return <g key={i}><circle cx={x} cy={y} r="7" fill={m.kind==="observed"?"#70b68d":"#d5a653"} stroke="#eee"/>{m.kind==="hidden"&&<text x={x} y={y+4} fontSize="11" textAnchor="middle" fill="#1e222b">?</text>}</g>;})}
    </svg>}
    {markers.map((m,i)=><div key={i} className="env-comparison-row">{m.kind==="observed"?<Eye size={16}/>:<MapPin size={16}/>}<span>{m.kind==="observed"?m.name:tr("anonymousMarker")}</span></div>)}
    {projection.presence&&<p><HelpCircle size={16}/> {tr("presenceOnly")}</p>}
    {!markers.length&&!projection.presence&&<p>{tr("noInformation")}</p>}
   </>}
  </EnvironmentDisclosure>
 </section>;
}
