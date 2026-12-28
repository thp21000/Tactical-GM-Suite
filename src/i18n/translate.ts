import type {TranslationParams} from "./types";
import data from "./localeData";
import {localeTemplate,hasFrenchTemplate} from "./localePack";
import type {LanguagePreference} from "../core/config/appOptions";

export function translate(language:LanguagePreference,key:string,params?:TranslationParams):string{
 const template=localeTemplate(data,language,key)??key;
 return params?template.replace(/\{(.*?)\}/g,(_,raw:string)=>{const k=raw.trim();return params[k]===undefined?"{"+k+"}":String(params[k]);}):template;
}
// For legacy static label tables only, never for user-created names or notes.
export function uiLabelKey(label:string):string{
 return "ui."+label.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/œ/g,"oe").replace(/[^a-z0-9]+/g,".").replace(/^\.|\.$/g,"");
}
export function localizeUiLabel(language:LanguagePreference,label:string):string{
 const key=uiLabelKey(label);
 return hasFrenchTemplate(data,key)?translate(language,key):label;
}
