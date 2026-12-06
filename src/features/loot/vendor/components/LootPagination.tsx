import {buttons} from "../styles/ui";
import {ChevronsLeft,ChevronLeft,ChevronRight,ChevronsRight} from "lucide-react";
import {useI18n} from "../i18n";
import {lootPageRange} from "../../lootPagination";

type Props={total:number;page:number;size:number;onChange:(page:number)=>void;kind:"tables"|"items"};
export default function LootPagination({total,page,size,onChange,kind}:Props){
  const {t}=useI18n();
  const range=lootPageRange(total,page,size);
  if(range.pages<=1)return null;
  const label=t("pagination."+kind);
  return (
    <nav aria-label={label} className="loot-pagination">
      <button type="button" style={buttons.icon} disabled={range.page===0} onClick={()=>onChange(0)} aria-label={t("pagination.first")}><ChevronsLeft size={15} aria-hidden="true"/></button>
      <button type="button" style={buttons.icon} disabled={range.page===0} onClick={()=>onChange(range.page-1)} aria-label={t("pagination.previous")}><ChevronLeft size={15} aria-hidden="true"/></button>
      <span aria-live="polite">
        {label} · {t("pagination.range",{start:range.start+1,end:range.end,total,page:range.page+1,pages:range.pages})}
      </span>
      <button type="button" style={buttons.icon} disabled={range.page===range.pages-1} onClick={()=>onChange(range.page+1)} aria-label={t("pagination.next")}><ChevronRight size={15} aria-hidden="true"/></button>
      <button type="button" style={buttons.icon} disabled={range.page===range.pages-1} onClick={()=>onChange(range.pages-1)} aria-label={t("pagination.last")}><ChevronsRight size={15} aria-hidden="true"/></button>
    </nav>
  );
}
