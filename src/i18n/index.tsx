import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import type { LanguagePreference } from "../core/config/appOptions";
import { useAppPreferences } from "../core/preferences/AppPreferencesProvider";
import {translate,localizeUiLabel} from "./translate";
export {translate} from "./translate";
import type {TranslateFunction} from "./types";

type I18nContextValue = {
  language: LanguagePreference;
  setLanguage: (language: LanguagePreference) => void;
  t: TranslateFunction;
  ui:(label:string)=>string;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const { language, setLanguage } = useAppPreferences();
  useEffect(()=>{document.documentElement.lang=language;},[language]);

  const t = useCallback<TranslateFunction>(
    (key, params) => translate(language, key, params),
    [language],
  );

  const ui=useCallback((label:string)=>localizeUiLabel(language,label),[language]);
  const value = useMemo<I18nContextValue>(
    () => ({ language, setLanguage, t,ui }),
    [language, setLanguage, t,ui],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used inside I18nProvider.");
  }
  return context;
}
