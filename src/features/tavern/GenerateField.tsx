import {useId,type ReactNode} from "react";
import {Dices} from "lucide-react";
import {useI18n} from "../../i18n";
export function GenerateField({label,generate,children}:{label:string;generate:()=>void;children:ReactNode}){
 const {t}=useI18n(),id=useId();
 return <div className="tavern-generate-field" role="group" aria-labelledby={id}><div className="tavern-generate-heading"><span id={id}>{label}</span><button type="button" title={t("tavern.generateField")} aria-label={t("tavern.generateField")+" : "+label} onClick={generate}><Dices size={16}/></button></div>{children}</div>;
}
