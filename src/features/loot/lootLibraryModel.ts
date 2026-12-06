import type {GameSystem,LootTable} from "./vendor/types";
export const LOOT_SYSTEMS=["PF2E","DND5E"] as const;
export const lootLegacyKey=(system:GameSystem)=>"tgm-loot-tables-"+system.toLowerCase();
export const lootDocumentKey=(system:GameSystem)=>"fr.quentin.tactical-gm-suite/loot-library/"+system;
export const lootLibrarySignal=(system:GameSystem)=>"tgm-loot-library-revision-"+system;
export const lootMigrationKey=(system:GameSystem)=>"tgm-loot-library-migrated-"+system;
export type LootLibraryDocument={version:1;revision:string;tables:LootTable[]};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const text=(v:unknown):v is string=>typeof v==="string";
const finite=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v);
export function validateLootTables(value:unknown,system:GameSystem):LootTable[]{
 if(!Array.isArray(value))throw Error("lootLibraryInvalid");
 const ids=new Set<string>();
 for(const t of value){
  if(!record(t)||!text(t.id)||!t.id||ids.has(t.id)||!text(t.name)||t.system!==system||!text(t.createdAt)||!text(t.updatedAt)||!Array.isArray(t.items))throw Error("lootLibraryInvalid");
  ids.add(t.id);const items=new Set<string>();
  for(const i of t.items){
   if(!record(i)||!text(i.id)||!i.id||items.has(i.id)||!text(i.name)||!text(i.url)||!finite(i.level)||!text(i.category)||typeof i.magic!=="boolean"||!text(i.type)||!text(i.rarity)||!finite(i.valueAmount)||!["pc","pa","po","pp",...(system==="DND5E"?["pe"]:[])].includes(String(i.valueCurrency)))throw Error("lootLibraryInvalid");
   items.add(i.id);
  }
 }
 return value as LootTable[];
}
export function normalizeLootDocument(raw:unknown,system:GameSystem):LootLibraryDocument{
 if(!record(raw)||raw.version!==1||!text(raw.revision)||!raw.revision)throw Error("lootLibraryInvalid");
 return {version:1,revision:raw.revision,tables:validateLootTables(raw.tables,system)};
}
export function chooseLootDocument(existing:unknown,legacy:string|null,migrated:boolean,system:GameSystem,newRevision:()=>string):LootLibraryDocument{
 if(existing!==undefined){
  const doc=normalizeLootDocument(existing,system);
  if(legacy!==null&&JSON.stringify(validateLootTables(JSON.parse(legacy),system))!==JSON.stringify(doc.tables))throw Error("lootLibraryConflict");
  return doc;
 }
 if(migrated)throw Error("lootLibraryMissing");
 return {version:1,revision:newRevision(),tables:legacy===null?[]:validateLootTables(JSON.parse(legacy),system)};
}
export function changeLootDocument(current:unknown,system:GameSystem,expected:string,tables:LootTable[],revision:()=>string){
 const doc=normalizeLootDocument(current,system);
 if(doc.revision!==expected)throw Error("lootLibraryConflict");
 validateLootTables(tables,system);
 return JSON.stringify(tables)===JSON.stringify(doc.tables)?doc:{version:1 as const,revision:revision(),tables};
}
