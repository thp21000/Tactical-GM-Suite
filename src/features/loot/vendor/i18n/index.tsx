import {useCallback} from "react";
import {useI18n as useSuiteI18n} from "../../../../i18n";
export type Language="fr"|"en";
export function useI18n(){
 const {language,t}=useSuiteI18n();
 const lootT=useCallback((key:string,params?:Record<string,string|number>)=>t("lootAddon."+key,params),[t]);
 return {language,t:lootT};
}
