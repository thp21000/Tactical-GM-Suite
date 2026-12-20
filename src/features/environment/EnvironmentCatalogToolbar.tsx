import {Search,X} from "lucide-react";
import {useI18n} from "../../i18n";
type Choice={value:string;label:string};
type Props={query:string;onQuery:(value:string)=>void;count:number;total:number;disabled?:boolean;filter?:string;onFilter?:(value:string)=>void;choices?:readonly Choice[];filterLabel?:string;placeholder?:string};
export function EnvironmentCatalogToolbar({query,onQuery,count,total,disabled=false,filter="",onFilter,choices,filterLabel,placeholder}:Props){
 const {t}=useI18n(),tr=(key:string)=>t("environment.catalog."+key);
 return <div className="env-catalog-toolbar">
  <div className="env-catalog-fields">
   <label><span><Search size={14} aria-hidden="true"/>{tr("search")}</span><input type="search" maxLength={100} disabled={disabled} value={query} onChange={e=>onQuery(e.target.value)} placeholder={placeholder??tr("search")}/></label>
   {choices&&onFilter&&<label>{filterLabel??tr("filter")}<select disabled={disabled} value={filter} onChange={e=>onFilter(e.target.value)}><option value="">{tr("all")}</option>{choices.map(c=><option key={c.value} value={c.value}>{c.label}</option>)}</select></label>}
  </div>
  <div className="env-catalog-summary"><small role="status">{tr("results").replace("{count}",String(count)).replace("{total}",String(total))}</small>{(query||filter)&&<button type="button" disabled={disabled} onClick={()=>{onQuery("");onFilter?.("");}}><X size={13} aria-hidden="true"/>{tr("reset")}</button>}</div>
  {!count&&<p role="status">{tr("empty")}</p>}
 </div>;
}
