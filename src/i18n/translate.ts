import type {LocaleDictionary,TranslationParams} from "./types";
import type {LanguagePreference} from "../core/config/appOptions";
const files=import.meta.glob<LocaleDictionary>("./locales/*.json",{eager:true,import:"default"});
const dictionaries=Object.fromEntries(Object.entries(files).map(([path,dictionary])=>[path.split("/").pop()!.replace(/\.json$/,""),dictionary])) as Record<string,LocaleDictionary>;
export function translate(language:LanguagePreference,key:string,params?:TranslationParams):string{
 const template=dictionaries[language]?.[key]??dictionaries.fr?.[key]??key;
 return params?template.replace(/\{(.*?)\}/g,(_,raw:string)=>{const k=raw.trim();return params[k]===undefined?"{"+k+"}":String(params[k]);}):template;
}
// For legacy static label tables only, never for user-created names or notes.
export function uiLabelKey(label:string):string{
 return "ui."+label.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/œ/g,"oe").replace(/[^a-z0-9]+/g,".").replace(/^\.|\.$/g,"");
}
export function localizeUiLabel(language:LanguagePreference,label:string):string{
 const key=uiLabelKey(label);
 return dictionaries.fr?.[key]!==undefined?translate(language,key):label;
}
