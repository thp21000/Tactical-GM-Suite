import {ChevronLeft,ChevronRight,Swords} from "lucide-react";
import {useI18n} from "../../../i18n";
type Props={round:number;activeName:string;hasActive:boolean;isGm:boolean;busy:boolean;canNext:boolean;canPrevious:boolean;onNextTurn:()=>Promise<boolean>;onPreviousTurn:()=>Promise<boolean>};
export function InitiativeRoundControls({round,activeName,hasActive,isGm,busy,canNext,canPrevious,onNextTurn,onPreviousTurn}:Props){
 const {t}=useI18n();
 return <section className="core-ws-surface init-turn" aria-label={t("initiative.active")}>
   <div className="init-turn-top"><div className="init-round"><span>{t("initiative.round")}</span><strong>{round}</strong></div><div className="init-turn-name" aria-live="polite"><small><Swords size={13}/>{t("initiative.active")}</small><strong data-active={hasActive}>{activeName}</strong></div>
   {isGm?<div className="init-turn-buttons"><button type="button" disabled={busy||!canPrevious} onClick={()=>void onPreviousTurn()}><ChevronLeft size={17}/>{t("initiative.previous")}</button><button type="button" className="init-primary" disabled={busy||!canNext} onClick={()=>void onNextTurn()}>{t("initiative.next")}<ChevronRight size={17}/></button></div>:null}
   </div>
 </section>;
}
