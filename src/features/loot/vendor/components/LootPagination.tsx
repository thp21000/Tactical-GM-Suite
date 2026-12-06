import {buttons,colors} from "../styles/ui";
import {useI18n} from "../i18n";
import {lootPageRange} from "../../lootPagination";

type Props={total:number;page:number;size:number;onChange:(page:number)=>void;kind:"tables"|"items"};
export default function LootPagination({total,page,size,onChange,kind}:Props){
  const {t}=useI18n();
  const range=lootPageRange(total,page,size);
  if(range.pages<=1)return null;
  const label=t("pagination."+kind);
  return (
    <nav aria-label={label} style={{display:"flex",alignItems:"center",justifyContent:"center",flexWrap:"wrap",gap:"8px",margin:"12px 0",minWidth:0}}>
      <button type="button" style={buttons.secondary} disabled={range.page===0} onClick={()=>onChange(0)} aria-label={t("pagination.first")}>«</button>
      <button type="button" style={buttons.secondary} disabled={range.page===0} onClick={()=>onChange(range.page-1)} aria-label={t("pagination.previous")}>‹</button>
      <span aria-live="polite" style={{color:colors.textSoft,textAlign:"center"}}>
        {label} · {t("pagination.range",{start:range.start+1,end:range.end,total,page:range.page+1,pages:range.pages})}
      </span>
      <button type="button" style={buttons.secondary} disabled={range.page===range.pages-1} onClick={()=>onChange(range.page+1)} aria-label={t("pagination.next")}>›</button>
      <button type="button" style={buttons.secondary} disabled={range.page===range.pages-1} onClick={()=>onChange(range.pages-1)} aria-label={t("pagination.last")}>»</button>
    </nav>
  );
}
