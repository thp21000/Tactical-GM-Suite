import {Beer} from "lucide-react";
import {useI18n} from "../../i18n";
import type {Tavern} from "./tavernModel";
import type {TavernAppearance} from "./tavernMediaModel";
import "./tavernImmersion.css";
export function TavernArrivalVisual({name,subtitle,appearance,standing="standard",preview=false,elapsed=0}:{name:string;subtitle:string;appearance:TavernAppearance;standing?:Tavern["standing"];preview?:boolean;elapsed?:number}){
 const {t}=useI18n();
 return <div className={"tavern-arrival"+(preview?" tavern-arrival-preview":"")} data-tavern-theme={appearance.theme} data-tavern-standing={standing} style={preview?undefined:{animationDuration:appearance.duration+"s",animationDelay:-elapsed+"ms"}}>
  <div className="tavern-arrival-band"><div className="tavern-arrival-content">
   {appearance.imageUrl?<div className="tavern-arrival-image"><img key={appearance.imageUrl} src={appearance.imageUrl} alt="" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.hidden=true;}}/><Beer className="tavern-arrival-icon" size={40}/></div>:<Beer className="tavern-arrival-icon" size={40}/>}
   <div className="tavern-arrival-copy"><p className="tavern-arrival-lead">{t("tavern.arrivalLead")}</p><h1>{name}</h1>{subtitle?<p className="tavern-arrival-subtitle">{subtitle}</p>:null}</div>
  </div></div>
 </div>;
}
