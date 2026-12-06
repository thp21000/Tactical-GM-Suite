import OBR from "@owlbear-rodeo/sdk";
import {modifyLocalDocument,readLocalDocument} from "../../core/storage/localDatabase";
import {lootDocumentKey,lootLegacyKey,lootLibrarySignal,lootMigrationKey,chooseLootDocument,changeLootDocument,normalizeLootDocument,validateLootTables,type LootLibraryDocument} from "./lootLibraryModel";
import type {GameSystem,LootTable} from "./vendor/types";
const uuid=()=>crypto.randomUUID();
async function requireGm(roomId:string){
 if(OBR.isAvailable&&(!OBR.isReady||OBR.room.id!==roomId||await OBR.player.getRole()!=="GM"))throw Error("gmOnly");
}
function signal(system:GameSystem){try{localStorage.setItem(lootLibrarySignal(system),uuid());}catch(error){console.warn("[Loot library signal]",error);}}
function legacyState(system:GameSystem){return {legacy:localStorage.getItem(lootLegacyKey(system)),migrated:localStorage.getItem(lootMigrationKey(system))==="1"};}
// One browser-wide library per system, as before. IndexedDB transactions
// serialize competing windows, including windows in different rooms.
async function initialize(system:GameSystem,roomId:string){
 await requireGm(roomId);
 const {legacy,migrated}=legacyState(system);
 const key=lootDocumentKey(system);
 const existing=await readLocalDocument<unknown>(key);
 const doc=existing===undefined?await modifyLocalDocument<LootLibraryDocument>(key,current=>chooseLootDocument(current,legacy,migrated,system,uuid)):chooseLootDocument(existing,legacy,migrated,system,uuid);
 await requireGm(roomId);
 // Only erase a legacy value after a committed transaction and fresh
 // equality check. The marker prevents a missing database becoming an empty library.
 if(!migrated||legacy!==null){
  if(localStorage.getItem(lootLegacyKey(system))!==legacy)throw Error("lootLibraryConflict");
  localStorage.setItem(lootMigrationKey(system),"1");
  if(legacy!==null)localStorage.removeItem(lootLegacyKey(system));
  signal(system);
 }
 return doc;
}
export async function readLootLibrary(system:GameSystem,roomId:string){return initialize(system,roomId);}
export async function commitLootLibrary(system:GameSystem,roomId:string,expected:string,tables:LootTable[]){
 await requireGm(roomId);
 const {legacy,migrated}=legacyState(system);
 if(legacy!==null||!migrated)throw Error("lootLibraryConflict");
 const doc=await modifyLocalDocument<LootLibraryDocument>(lootDocumentKey(system),current=>changeLootDocument(current,system,expected,tables,uuid));
 if(doc.revision!==expected)signal(system);
 return doc;
}
// Export must not initialize or migrate anything.
export async function collectLootLibrary(system:GameSystem,roomId:string):Promise<LootTable[]|null>{
 await requireGm(roomId);
 const existing=await readLocalDocument<unknown>(lootDocumentKey(system)),{legacy,migrated}=legacyState(system);
 if(existing===undefined&&!migrated&&legacy===null)return null;
 const doc=chooseLootDocument(existing,legacy,migrated,system,uuid);
 await requireGm(roomId);return doc.tables;
}
export async function restoreLootLibrary(system:GameSystem,roomId:string,value:unknown){
 await requireGm(roomId);
 const tables=value===null?[]:validateLootTables(value,system),legacy=localStorage.getItem(lootLegacyKey(system));
 await modifyLocalDocument<LootLibraryDocument>(lootDocumentKey(system),()=>({version:1,revision:uuid(),tables}));
 await requireGm(roomId);
 if(localStorage.getItem(lootLegacyKey(system))!==legacy)throw Error("lootLibraryConflict");
 localStorage.setItem(lootMigrationKey(system),"1");
 if(legacy!==null)localStorage.removeItem(lootLegacyKey(system));
 signal(system);
}
