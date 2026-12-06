import {STORAGE_KEYS} from "../constants/ids";
import {readPreferences} from "../storage/preferences";
import {createModuleLifecycle} from "./moduleLifecycle";

// Preferences are local and storage events arrive from the separate action iframe.
// Keep room-authoritative maintenance outside this opt-in service.
export function watchLocalModule(moduleId:string,start:()=>()=>void):()=>void{
 const lifecycle=createModuleLifecycle(start);
 const refresh=()=>{
  try{lifecycle.update(readPreferences().moduleStates[moduleId]===true);}
  catch(error){console.warn("[TGM module lifecycle]",moduleId,error);}
 };
 const onStorage=(event:StorageEvent)=>{
  if(event.key===null||event.key===STORAGE_KEYS.PREFERENCES)refresh();
 };
 window.addEventListener("storage",onStorage);
 refresh();
 return ()=>{window.removeEventListener("storage",onStorage);lifecycle.dispose();};
}
