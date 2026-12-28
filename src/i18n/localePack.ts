import type {LocaleDictionary} from "./types";
import type {LanguagePreference} from "../core/config/appOptions";

export type PackedLocaleData = Record<string, string | [string | null, string | null]>;

// Identical translations share a single string; differing translations share the key.
// null denotes absence, not an empty translation.
export function packLocales(fr: LocaleDictionary, en: LocaleDictionary): PackedLocaleData {
  const keys = new Set([...Object.keys(fr), ...Object.keys(en)]);
  return Object.fromEntries([...keys].map(key => {
    const f = Object.prototype.hasOwnProperty.call(fr, key) ? fr[key] : null;
    const e = Object.prototype.hasOwnProperty.call(en, key) ? en[key] : null;
    const value: PackedLocaleData[string] = f !== null && f === e ? f : [f, e];
    return [key, value];
  }));
}

export function localeTemplate(data: PackedLocaleData, language: LanguagePreference, key: string): string | undefined {
  if (!Object.prototype.hasOwnProperty.call(data, key)) return undefined;
  const entry = data[key];
  return typeof entry === "string" ? entry : (language === "en" ? entry[1] ?? entry[0] : entry[0]) ?? undefined;
}

export function hasFrenchTemplate(data: PackedLocaleData, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(data, key) && (typeof data[key] === "string" || data[key][0] !== null);
}
