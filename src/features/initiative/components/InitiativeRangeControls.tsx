import {useAppPreferences} from "../../../core/preferences/AppPreferencesProvider";
import {useState} from "react";
import {MoveHorizontal,Footprints,Crosshair,Check,X} from "lucide-react";
import {useI18n} from "../../../i18n";
import type {RangeTokenProfile} from "../../range/services/rangeTokenProfile";
import type {TurnRangePatch} from "../../range/services/rangeTurnModel";
import {FIST,reachObjectLabel} from "../../range/services/reachModel";
type Props={profile:RangeTokenProfile;busy:boolean;onChange:(patch:TurnRangePatch)=>Promise<boolean>};
export function InitiativeRangeControls({profile:p,busy,onChange}:Props){
 const {gameSystem:system}=useAppPreferences();
 const {language,t}=useI18n(),tr=(key:string)=>t("initiative."+key);
 const [open,setOpen]=useState(false);
 const chosen=p.reachObjects.filter(o=>o.show);
 async function select(id:string|null){if(await onChange({reachId:id}))setOpen(false);}
 return <section className="init-range-tools" aria-label={tr("rangeTools")}>
  <div className="init-toolbar">
   <button type="button" disabled={busy} aria-pressed={p.arrows} onClick={()=>void onChange({arrows:!p.arrows})}><MoveHorizontal size={15}/>{tr("rangeArrows")}</button>
   <button type="button" disabled={busy} aria-pressed={p.circles} onClick={()=>void onChange({circles:!p.circles})}><Footprints size={15}/>{tr("rangeMovement")}</button>
   <button type="button" disabled={busy} aria-pressed={chosen.length>0} aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Crosshair size={15}/>{tr("rangeReach")}</button>
  </div>
  {open?<div className="core-ws-surface init-range-picker">
   <strong>{tr("rangeChooseObject")}</strong>
   {p.reachObjects.map(o=><button type="button" key={o.id} disabled={busy} onClick={()=>void select(o.id)}><span>{o.id===FIST.id?t("range.fist"):o.name}</span><small>{reachObjectLabel(o,system,language,t("range.contact"))}</small>{o.show?<Check size={14}/>:null}</button>)}
   <button type="button" disabled={busy} onClick={()=>void select(null)}><X size={14}/>{tr("rangeHideReach")}</button>
  </div>:null}
 </section>;
}
