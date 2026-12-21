// Versioned, allow-listed backup format. No arbitrary extension or browser keys.
export const BACKUP_FORMAT="tactical-gm-suite.backup";
export const BACKUP_VERSION=1;
export const scopes=["stats","range","initiative","all"] as const;
export type BackupScope=typeof scopes[number];
const prefix="fr.quentin.tactical-gm-suite/";
export const roomKeys={stats:[prefix+"stat-tracker-state",prefix+"stats-room-settings"],range:[prefix+"range-state"],initiative:[prefix+"initiative-state"],all:[prefix+"core-state",prefix+"stat-tracker-state",prefix+"stats-room-settings",prefix+"range-state",prefix+"initiative-state"]} as const;
export const tokenKeys={stats:[prefix+"stats-token-link",prefix+"stats-private-note",prefix+"token-player-assignment"],range:[prefix+"range-token-profile",prefix+"range-token-profile-dnd5e"],initiative:[prefix+"initiative-profile",prefix+"initiative-visibility"],all:[prefix+"stats-token-link",prefix+"stats-private-note",prefix+"token-player-assignment",prefix+"range-token-profile",prefix+"range-token-profile-dnd5e",prefix+"initiative-profile",prefix+"initiative-visibility",prefix+"boss-profile",prefix+"tavern-npc",...["PF2E","DND5E","GENERIC"].map(system=>prefix+"environment/vision/"+system)]} as const;
export const sceneWeatherKey=prefix+"calendar/sceneWeather";
export const sceneInitiativeKey=prefix+"initiative-state";
export const environmentSceneKeys=[prefix+"environment/weather",prefix+"environment/solar",prefix+"environment/zones",prefix+"environment/architecture",prefix+"environment/lights",prefix+"environment/rulesAmbient",prefix+"environment/fogCompatibility",prefix+"environment/contextConfig",prefix+"environment/pause",prefix+"environment/eventSchedule"] as const;
export const sceneKeys={stats:[],range:[],initiative:[sceneInitiativeKey],all:[sceneWeatherKey,sceneInitiativeKey,...environmentSceneKeys]} as const;
export const uiPrefix=prefix+"ui-v1/";
export function localKeys(scope:BackupScope,roomId:string){
 const stats=[prefix+"stat-tracker-state",prefix+"stats-presets/"+roomId,prefix+"stats-private-notes/"+roomId],range=[prefix+"range-preferences",prefix+"reach-library/"+roomId],initiative=[prefix+"initiative-fallback-state"];
 return scope==="stats"?stats:scope==="range"?range:scope==="initiative"?initiative:[...stats,...range,...initiative,prefix+"preferences",prefix+"module-states",prefix+"tavern-library/"+roomId,prefix+"environment-library/"+roomId,prefix+"environment-event-library/"+roomId,prefix+"tavern-bookings/"+roomId,prefix+"tavern-life/"+roomId,prefix+"tavern-live/"+roomId+"/orders","tgm-calendar.project."+roomId,"tgm-loot-tables-pf2e","tgm-loot-tables-dnd5e","tgm-loot-tables-ui-state-PF2E","tgm-loot-tables-ui-state-DND5E","tgm-loot-room-state:"+roomId];
}
export function localAllowed(scope:BackupScope,roomId:string,key:string){
 return localKeys(scope,roomId).includes(key)||key.startsWith(uiPrefix)&&(scope==="all"||key.slice(uiPrefix.length).startsWith(scope+"/")||key.slice(uiPrefix.length).startsWith("scroll/"+scope+"/"));
}
export type BackupToken={id:string;metadata:Record<string,unknown>;visible?:boolean};
export type Backup={format:typeof BACKUP_FORMAT;version:1;scope:BackupScope;createdAt:string;roomId:string;gameSystem:string;sceneAnchors:string[];room:Record<string,unknown>;scene:Record<string,unknown>;tokens:BackupToken[];local:Record<string,unknown>};
export const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const keysAllowed=(v:unknown,keys:readonly string[])=>record(v)&&Object.keys(v).every(k=>keys.includes(k));
export function parseBackup(value:unknown,scope:BackupScope):Backup{
 if(!record(value)||value.format!==BACKUP_FORMAT||value.version!==BACKUP_VERSION||value.scope!==scope||typeof value.roomId!=="string"||!value.roomId||typeof value.createdAt!=="string"||!["PF2E","DND5E","GENERIC"].includes(String(value.gameSystem)))throw Error("format");
 if(!keysAllowed(value.room,roomKeys[scope])||!keysAllowed(value.scene,sceneKeys[scope])||!record(value.local)||!Object.keys(value.local).every(k=>localAllowed(scope,value.roomId as string,k)))throw Error("keys");
 if(!Array.isArray(value.sceneAnchors)||!value.sceneAnchors.every(k=>typeof k==="string"&&k)||new Set(value.sceneAnchors).size!==value.sceneAnchors.length||!Array.isArray(value.tokens))throw Error("scene");
 const ids=new Set<string>();
 for(const t of value.tokens){
   if(!record(t)||typeof t.id!=="string"||!t.id||ids.has(t.id)||!value.sceneAnchors.includes(t.id)||!keysAllowed(t.metadata,tokenKeys[scope])||(t.visible!==undefined&&(scope!=="all"&&scope!=="initiative"||typeof t.visible!=="boolean")))throw Error("token");
   ids.add(t.id);
 }
 for(const v of Object.values(value.room as Record<string,unknown>))if(v!==null&&!record(v))throw Error("room");
 for(const [k,v] of Object.entries(value.scene as Record<string,unknown>))if(v!==null&&!record(v)&&!(k===prefix+"environment/rulesAmbient"&&["auto","bright","dim","dark"].includes(String(v)))&&!(k===prefix+"environment/fogCompatibility"&&["auto","external"].includes(String(v))))throw Error("scene");
 return value as unknown as Backup;
}
export function assertBackupTarget(backup:Backup,roomId:string,system:string,anchorIds:readonly string[]){
 if(backup.roomId!==roomId)throw Error("roomMismatch");
 if(backup.scope!=="all"&&backup.gameSystem!==system)throw Error("systemMismatch");
 if((backup.tokens.length||Object.keys(backup.scene).length)&&(!backup.sceneAnchors.length||!backup.sceneAnchors.every(id=>anchorIds.includes(id))))throw Error("sceneMismatch");
}
