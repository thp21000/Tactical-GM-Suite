import type { LocaleCode } from "../domain/types";
import {translate} from "../../../../i18n/translate";
export type MessageDictionary=Record<string,string>;
export const t=(locale:LocaleCode,key:string):string=>translate(locale,"calendarAddon."+key);
