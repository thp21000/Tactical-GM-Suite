import {subscribePlayerChange} from "../../core/obr/sdkEvents";
import {translate} from "../../i18n/translate";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {readGameSystem,subscribeGameSystem,setRoomGameSystem} from "./roomGameSystem";
import { STORAGE_KEYS } from "../constants/ids";
import type {
  GameSystemPreference,
  LanguagePreference,
} from "../config/appOptions";
import {
  normalizeModuleStates,
  type ModuleStateMap,
} from "../modules/moduleState";
import {
  readPreferences,
  resetPreferences,
  savePreferences,
  type Preferences,
} from "../storage/preferences";

type AppPreferencesContextValue = {
  preferences: Preferences;
  storageStatus: "saving" | "saved" | "error";
  language: LanguagePreference;
  gameSystem: GameSystemPreference;
  moduleStates: ModuleStateMap;
  setLanguage: (language: LanguagePreference) => void;
  setGameSystem: (gameSystem: GameSystemPreference) => void;
  canSetGameSystem:boolean;
  systemError:string|null;
  setModuleEnabled: (moduleId: string, enabled: boolean) => void;
  resetLocalPreferences: () => void;
};

const AppPreferencesContext = createContext<AppPreferencesContextValue | null>(null);

export function AppPreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<Preferences>(() => readPreferences());

  const [storageStatus,setStorageStatus]=useState<"saving"|"saved"|"error">("saving");
  useEffect(() => {
    setStorageStatus(savePreferences(preferences)?"saved":"error");
  }, [preferences]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEYS.PREFERENCES) {
        setPreferences(readPreferences());
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const setLanguage = useCallback((language: LanguagePreference) => {
    setPreferences((current) => ({ ...current, language }));
  }, []);

  const [roomSystem,setRoomSystem]=useState<GameSystemPreference>("PF2E");
  const [roomLoaded,setRoomLoaded]=useState(!OBR.isAvailable);
  const [canSetGameSystem,setCanSetGameSystem]=useState(!OBR.isAvailable);
  const [systemError,setSystemError]=useState<string|null>(null);
  useEffect(()=>{
    if(!OBR.isAvailable)return;
    let active=true,off:undefined|(()=>void),offRole:undefined|(()=>void),revision=0,roleRevision=0;
    OBR.onReady(()=>{
      if(!active)return;
      off=subscribeGameSystem(system=>{revision++;if(active)setRoomSystem(system);});
      offRole=subscribePlayerChange(player=>{roleRevision++;if(active)setCanSetGameSystem(player.role==="GM");});
      const initial=revision,initialRole=roleRevision;
      void Promise.all([readGameSystem(),OBR.player.getRole()]).then(([system,role])=>{
        if(!active)return;
        if(initial===revision)setRoomSystem(system);
        if(initialRole===roleRevision)setCanSetGameSystem(role==="GM");
        setRoomLoaded(true);
      }).catch(e=>{if(active)setSystemError(String(e));});
    });
    return()=>{active=false;off?.();offRole?.();};
  },[]);
  const setGameSystem = useCallback((gameSystem: GameSystemPreference) => {
    setSystemError(null);
    if(OBR.isAvailable){
      if(!canSetGameSystem||!OBR.isReady)return;
      void setRoomGameSystem(gameSystem).catch(e=>setSystemError(String(e)));
    }else setPreferences((current)=>({...current,gameSystem}));
  }, [canSetGameSystem]);

  const setModuleEnabled = useCallback((moduleId: string, enabled: boolean) => {
    setPreferences((current) => ({
      ...current,
      moduleStates: normalizeModuleStates({
        ...current.moduleStates,
        [moduleId]: enabled,
      }),
    }));
  }, []);

  const resetLocalPreferences = useCallback(() => {
    setStorageStatus("saving");
    const defaults=resetPreferences();
    setPreferences({...defaults,moduleStates:{...defaults.moduleStates}});
  }, []);

  const value = useMemo<AppPreferencesContextValue>(
    () => ({
      preferences,
      storageStatus,
      language: preferences.language,
      gameSystem: OBR.isAvailable?roomSystem:preferences.gameSystem,
      canSetGameSystem,systemError,
      moduleStates: preferences.moduleStates,
      setLanguage,
      setGameSystem,
      setModuleEnabled,
      resetLocalPreferences,
    }),
    [
      preferences,
      storageStatus,roomSystem,canSetGameSystem,systemError,
      resetLocalPreferences,
      setGameSystem,
      setLanguage,
      setModuleEnabled,
    ],
  );

  return (
    <AppPreferencesContext.Provider value={value}>
      {roomLoaded?children:<main style={{padding:16}}><p role="status">{systemError?(translate(preferences.language,"ui.room.system.error")):(translate(preferences.language,"ui.room.system.loading"))}</p>{systemError?<button type="button" onClick={()=>window.location.reload()}>{translate(preferences.language,"ui.retry")}</button>:null}</main>}
    </AppPreferencesContext.Provider>
  );
}

export function useAppPreferences(): AppPreferencesContextValue {
  const context = useContext(AppPreferencesContext);
  if (!context) {
    throw new Error("useAppPreferences must be used inside AppPreferencesProvider.");
  }
  return context;
}
