import {ARCHITECTURE_KEY,parseArchitecture,architectureWireRecord} from "../../features/environment/architectureModel";
import {isSupportedLightShape} from "../../features/environment/lightSceneService";
import {eventLibraryKey,parseEventLibrary} from "../../features/environment/eventLibraryModel";
import {ambienceLibraryKey,parseAmbienceLibrary,validateEnvironmentScene,validateEnvironmentToken} from "../../features/environment/environmentBackup";
import {jsonBytes} from "../storage/roomBudget";
import {calendarStorageKey,normalizeCampaignClock} from "../../features/tavern/tavernBookingStorage";
import {withTavernLock,commitLocalChanges} from "../../features/tavern/tavernLocalRepository";
import {TAVERN_NPC_KEY,parseNpcMarker,tavernActiveKey} from "../../features/tavern/tavernDialogueModel";
import {readMenu,sendTavern,LIVE_EVENT} from "../../features/tavern/tavernLiveStorage";
import {readGameHost,notifyClosedContest,GAME_EVENT} from "../../features/tavern/tavernGameLive";
import {stopTavernAmbience} from "../../features/tavern/tavernMediaLive";
import {grantKey} from "../../features/tavern/tavernOrderAuthorization";
import {normalizeOrders,orderStorageKey} from "../../features/tavern/tavernTransport";
import {normalizeLifeRegister,lifeStorageKey,emptyLifeRegister} from "../../features/tavern/tavernLifeModel";
import {normalizeBookingRegister,bookingStorageKey,emptyBookingRegister,assertCatalogBookings} from "../../features/tavern/tavernBookingModel";
import {normalizeTavernLibrary,tavernStorageKey,emptyTavernLibrary} from "../../features/tavern/tavernModel";
import {BOSS_KEY,normalizeBossProfile} from "../../features/boss/bossModel";
import {createOperationScope} from "../obr/operationScope";
import {subscribeSceneReady} from "../obr/sdkEvents";
import {updateRoomMetadata} from "../obr/roomGateway";
import {compactInitiativeState} from "../../features/initiative/services/initiativeRoomCompaction";
import {compactRoomStatsState,compactStatRoomSettings} from "../../features/stats/services/statRoomCompaction";
import {LOOT_SYSTEMS,lootLegacyKey,validateLootTables} from "../../features/loot/lootLibraryModel";
import {collectLootLibrary,restoreLootLibrary} from "../../features/loot/lootLibraryStorage";
import {assertConditionTextReferences} from "../../features/stats/services/statConditionPrivateText";
import {PRIVATE_NOTE_KEY,privateNotesKey,readPrivateNoteRef,normalizePrivateNotes,mergePrivateNotes} from "../../features/stats/services/statPrivateNoteModel";
import {readStoredPrivateNotes,restorePrivateNotes} from "../../features/stats/services/statPrivateNoteStorage";
import {statsPresetKey,legacyPresetSignature,presetsFromLegacy,normalizePresetDocument,stripRoomPresets} from "../../features/stats/services/statPresetDocuments";
import {readStoredPresets,restoreLocalPresets} from "../../features/stats/services/statPresetStorage";
import {saveCheckpoint,setRecoveryStatus} from "../storage/localDatabase";
import {planRoomWrite} from "../storage/roomBudget";
import {backupLockName} from "./automaticBackup";
import {readRoomMetadata} from "../obr/roomGateway";
import OBR,{type Item,type Metadata} from "@owlbear-rodeo/sdk";
import {APP_VERSION} from "../constants/version";
import {ROOM_METADATA_KEYS,STORAGE_KEYS} from "../constants/ids";
import {readPreferences} from "../storage/preferences";
import {isGameSystemPreference,isLanguagePreference} from "../config/appOptions";
import {roomGameSystem} from "../preferences/roomGameSystem";
import {isSupportedTacticalTokenItem} from "../tokens/tokenEligibility";
import {readStatTrackerState,normalizeStatTrackerState} from "../../features/stats/services/statStorage";
import {readStatRoomSettings,STAT_ROOM_SETTINGS_METADATA_KEY} from "../../features/stats/services/statRoomSettings";
import {readStatTokenLinkMetadata,STAT_TOKEN_LINK_METADATA_KEY} from "../../features/stats/services/statTokenSceneLinks";
import {readTokenPlayerAssignment,TOKEN_PLAYER_ASSIGNMENT_METADATA_KEY} from "../tokens/tokenPlayerAssignment";
import {readInitiativeState} from "../../features/initiative/services/initiativeStorage";
import {createEmptyEncounter} from "../../features/initiative/services/initiativeParticipants";
import {normalizeEncounter,isCombatActive} from "../../features/initiative/services/initiativeEncounter";
import {INITIATIVE_PROFILE_KEY,INITIATIVE_VISIBILITY_KEY,readInitiativeProfile} from "../../features/initiative/services/initiativeTokenProfile";
import {RANGE_TOKEN_PROFILE_KEY,DND_RANGE_TOKEN_PROFILE_KEY,readRangeTokenProfile} from "../../features/range/services/rangeTokenProfile";
import {reachLibraryKey,hasLegacyReachLibrary,reachDocumentFromLegacy,prepareReachLibraryRestore,normalizeReachLibraryDocument} from "../../features/range/services/reachLibraryDocument";
import {readStoredReachLibrary,restoreLocalReachLibrary} from "../../features/range/services/reachLibraryStorage";
import {readRangePreferences} from "../../features/range/services/rangeStorage";
import {sanitizeCalendarProject} from "../../features/calendar/vendor/importExport/calendarImportExport";
import {saveCalendarProject} from "../../features/calendar/vendor/storage/calendarStorage";
import {BACKUP_FORMAT,BACKUP_VERSION,roomKeys,tokenKeys,sceneKeys,sceneInitiativeKey,localKeys,localAllowed,parseBackup,assertBackupTarget,record,type Backup,type BackupScope} from "./backupFormat";
export const MAX_BACKUP_BYTES=25*1024*1024;
const clean=<T>(v:T):T=>JSON.parse(JSON.stringify(v));
const anchor=(i:Item)=>i.layer==="MAP"||isSupportedTacticalTokenItem(i);
function backupGuard(){
 const enabled=OBR.isAvailable;
 if(enabled&&!OBR.isReady)throw Error("gmOnly");
 const scope=createOperationScope(()=>enabled?OBR.room.id:"local-dev");
 const off=enabled?subscribeSceneReady(()=>scope.invalidate()):()=>undefined;
 return {
  roomId:scope.roomId,
  assertCurrent:scope.assertCurrent,
  async check(){
   scope.assertCurrent();
   if(enabled&&await OBR.player.getRole()!=="GM")throw Error("gmOnly");
   scope.assertCurrent();
  },
  dispose(){scope.close();off();},
 };
}
async function context(){
 if(!OBR.isAvailable)return {roomId:"local-dev",gameSystem:readPreferences().gameSystem,room:{} as Metadata,items:[] as Item[],sceneReady:false};
 if(!OBR.isReady||await OBR.player.getRole()!=="GM")throw Error("gmOnly");
 const roomId=OBR.room.id;if(!roomId)throw Error("roomMismatch");
 const sceneReady=await OBR.scene.isReady();
 const room=await readRoomMetadata();
 return {roomId,gameSystem:roomGameSystem(room),room,sceneReady,items:sceneReady?await OBR.scene.items.getItems():[]};
}
const pick=(data:Record<string,unknown>,keys:readonly string[])=>Object.fromEntries(keys.map(k=>[k,data[k]===undefined?null:clean(data[k])]));
export async function collectBackup(scope:BackupScope):Promise<Backup>{
 const guard=backupGuard();
 try{
 await guard.check();
 const ctx=await context();
 guard.assertCurrent();
 const room=OBR.isAvailable?pick(ctx.room,roomKeys[scope]):{};
 // The old room key is accepted for import only, never exported as current initiative.
 delete room[ROOM_METADATA_KEYS.INITIATIVE_STATE];
 const local:Record<string,unknown>={};
 const allowed=new Set(localKeys(scope,ctx.roomId));
 for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&localAllowed(scope,ctx.roomId,k))allowed.add(k);}
 for(const key of allowed){if(key===statsPresetKey(ctx.roomId)||key===privateNotesKey(ctx.roomId)||key===reachLibraryKey(ctx.roomId)||LOOT_SYSTEMS.some(system=>lootLegacyKey(system)===key))continue;const raw=localStorage.getItem(key);local[key]=raw===null?null:JSON.parse(raw);}
 if(OBR.isAvailable&&(scope==="stats"||scope==="all")){
  const raw=room[ROOM_METADATA_KEYS.STAT_TRACKER_STATE],stored=await readStoredPresets(ctx.roomId);
  local[statsPresetKey(ctx.roomId)]=stored??(legacyPresetSignature(raw)!==undefined?presetsFromLegacy(raw):null);
  local[privateNotesKey(ctx.roomId)]=await readStoredPrivateNotes(ctx.roomId)??null;
 }
 if(!OBR.isAvailable){
  if(scope==="stats"||scope==="all")local[STORAGE_KEYS.STAT_TRACKER_STATE]=await readStatTrackerState();
  if(scope==="initiative"||scope==="all")local[STORAGE_KEYS.INITIATIVE_FALLBACK_STATE]=await readInitiativeState();
 }
 if(scope==="range"||scope==="all"){
  local[STORAGE_KEYS.RANGE_PREFERENCES]=readRangePreferences();
  if(OBR.isAvailable){
   const legacy=room[ROOM_METADATA_KEYS.RANGE_STATE],stored=await readStoredReachLibrary(ctx.roomId);
   local[reachLibraryKey(ctx.roomId)]=stored??(hasLegacyReachLibrary(legacy)?reachDocumentFromLegacy(legacy):null);
  }
 }
 if(scope==="all"){
   for(const system of LOOT_SYSTEMS)local[lootLegacyKey(system)]=await collectLootLibrary(system,ctx.roomId);
   local[STORAGE_KEYS.PREFERENCES]=readPreferences();
 }
 const tokens=ctx.items.filter(isSupportedTacticalTokenItem).map(item=>({id:item.id,metadata:pick(item.metadata,tokenKeys[scope]),...(scope==="initiative"||scope==="all"?{visible:item.visible}:{})}));
 await guard.check();
 const scene=ctx.sceneReady&&ctx.items.some(anchor)?pick(await OBR.scene.getMetadata(),sceneKeys[scope]):{};
 if(Object.prototype.hasOwnProperty.call(scene,sceneInitiativeKey)){
  const state=await readInitiativeState();
  scene[sceneInitiativeKey]=state.participants.length||isCombatActive(state)||scene[sceneInitiativeKey]!=null?compactInitiativeState(state):null;
 }
 await guard.check();
 return clean({format:BACKUP_FORMAT,version:BACKUP_VERSION,scope,createdAt:new Date().toISOString(),roomId:ctx.roomId,gameSystem:ctx.gameSystem,sceneAnchors:ctx.items.filter(anchor).map(i=>i.id).sort(),room,scene,tokens,local});
 }finally{guard.dispose();}
}
export function downloadBackup(backup:Backup,label=""){
 const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="tactical-gm-suite-"+backup.scope+"-"+APP_VERSION+"-"+backup.createdAt.slice(0,10)+label+".json";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function validateStats(value:unknown){
 if(!record(value)||!Array.isArray(value.tokens)||!Array.isArray(value.groups)||value.tokens.some(t=>!record(t)||typeof t.id!=="string"||!Array.isArray(t.trackers)||t.trackers.some(x=>!record(x)||typeof x.id!=="string"||typeof x.name!=="string"))||value.groups.some(g=>!record(g)||!Array.isArray(g.tokenIds)))throw Error("invalid");
 return normalizeStatTrackerState(value);
}
export async function prepareRestore(raw:unknown,scope:BackupScope){
 const backup=clean(parseBackup(raw,scope)),ctx=await context();
 assertBackupTarget(backup,ctx.roomId,ctx.gameSystem,ctx.items.filter(anchor).map(i=>i.id));
 if(isCombatActive(await readInitiativeState()))throw Error("activeCombat");
 if(backup.tokens.length&&(!ctx.sceneReady||backup.tokens.some(t=>!ctx.items.some(i=>i.id===t.id&&isSupportedTacticalTokenItem(i)))))throw Error("sceneMismatch");
 validateEnvironmentScene(backup.scene,ctx.items.filter(isSupportedTacticalTokenItem).map(i=>i.id),ctx.items.filter(isSupportedLightShape).map(i=>i.id),ctx.items.filter(i=>i.type==="IMAGE"&&i.layer==="MAP").map(i=>i.id));
 if(ctx.sceneReady&&Object.keys(backup.scene).length){const meta=await OBR.scene.getMetadata();const merged={...meta,...backup.scene};for(const [k,v] of Object.entries(backup.scene))if(v===null)delete merged[k];if(jsonBytes(merged)>256000)throw Error("roomQuota");}
 const room=backup.room;
 const notesKey=privateNotesKey(ctx.roomId);
 const notes=backup.local[notesKey]==null?undefined:normalizePrivateNotes(backup.local[notesKey]);
 const existingNotes=OBR.isAvailable&&(scope==="stats"||scope==="all")?await readStoredPrivateNotes(ctx.roomId):undefined;
 const combined=notes?mergePrivateNotes(existingNotes,notes):existingNotes;
 const statKey=ROOM_METADATA_KEYS.STAT_TRACKER_STATE,initKey=ROOM_METADATA_KEYS.INITIATIVE_STATE,rangeKey=ROOM_METADATA_KEYS.RANGE_STATE,coreKey=ROOM_METADATA_KEYS.CORE_STATE;
 if(room[statKey]!=null){
  const raw=room[statKey],key=statsPresetKey(ctx.roomId);
  if(record(raw)&&Array.isArray(raw.tokens))for(const token of raw.tokens)if(record(token))assertConditionTextReferences(token.conditions,combined);
  if(legacyPresetSignature(raw)!==undefined&&backup.local[key]==null)backup.local[key]=presetsFromLegacy(raw);
  room[statKey]=compactRoomStatsState(stripRoomPresets(validateStats(raw)));
 }
 // Convert old room-scoped exports to a scene-scoped restore, never write the legacy room key.
 if(Object.prototype.hasOwnProperty.call(room,initKey)){
   if(!Object.prototype.hasOwnProperty.call(backup.scene,sceneInitiativeKey))backup.scene[sceneInitiativeKey]=room[initKey];
   delete room[initKey];
 }
 if(Object.prototype.hasOwnProperty.call(backup.scene,sceneInitiativeKey)){
   if(!ctx.sceneReady||!backup.sceneAnchors.length)throw Error("sceneMismatch");
   const rawState=backup.scene[sceneInitiativeKey];
   const state=rawState==null?createEmptyEncounter():normalizeEncounter(rawState);
   if(state.rulesSystem&&state.rulesSystem!==backup.gameSystem)throw Error("systemMismatch");
   if(state.participants.some(p=>p.sourceItemId&&!ctx.items.some(i=>i.id===p.sourceItemId)))throw Error("sceneMismatch");
   backup.scene[sceneInitiativeKey]=compactInitiativeState(state);
 }
 if(OBR.isAvailable&&(scope==="range"||scope==="all")){
  const key=reachLibraryKey(ctx.roomId),prepared=prepareReachLibraryRestore(room[rangeKey],backup.local[key],ctx.room[rangeKey]);
  if(prepared.document)backup.local[key]=prepared.document;
  if(prepared.room!==undefined)room[rangeKey]=prepared.room;
 }
 if(room[STAT_ROOM_SETTINGS_METADATA_KEY]!=null)room[STAT_ROOM_SETTINGS_METADATA_KEY]=compactStatRoomSettings(readStatRoomSettings(room));
 const core=room[coreKey];
 if(core!=null&&(!record(core)||core.gameSystem!==backup.gameSystem||!isGameSystemPreference(core.gameSystem)))throw Error("invalid");
 for(const token of backup.tokens){
  const m=token.metadata;
  validateEnvironmentToken(m);
  if(m[TAVERN_NPC_KEY]!=null&&!parseNpcMarker(m[TAVERN_NPC_KEY]))throw Error("invalid");
  if(Object.prototype.hasOwnProperty.call(m,STAT_TOKEN_LINK_METADATA_KEY)&&!Object.prototype.hasOwnProperty.call(m,PRIVATE_NOTE_KEY))m[PRIVATE_NOTE_KEY]=null;
  if(m[PRIVATE_NOTE_KEY]!=null){const ref=readPrivateNoteRef(m[PRIVATE_NOTE_KEY]);if(!ref||combined?.notes[ref.id]===undefined||m[STAT_TOKEN_LINK_METADATA_KEY]==null)throw Error("privateNotesInvalid");m[PRIVATE_NOTE_KEY]=ref;}
  if(m[STAT_TOKEN_LINK_METADATA_KEY]!=null){const link=readStatTokenLinkMetadata({metadata:m});if(!link)throw Error("invalid");const rawLink=m[STAT_TOKEN_LINK_METADATA_KEY];if(record(rawLink)&&record(rawLink.profile))assertConditionTextReferences(rawLink.profile.conditions,combined);m[STAT_TOKEN_LINK_METADATA_KEY]=link;}
  if(m[TOKEN_PLAYER_ASSIGNMENT_METADATA_KEY]!=null&&!readTokenPlayerAssignment({metadata:m}))throw Error("invalid");
  if(m[BOSS_KEY]!=null){const boss=normalizeBossProfile(m[BOSS_KEY]);if(!boss)throw Error("invalid");m[BOSS_KEY]=boss;}
  if(m[INITIATIVE_PROFILE_KEY]!=null&&!readInitiativeProfile(m))throw Error("invalid");
  if(m[INITIATIVE_VISIBILITY_KEY]!=null&&typeof m[INITIATIVE_VISIBILITY_KEY]!=="boolean")throw Error("invalid");
  for(const [key,system] of [[RANGE_TOKEN_PROFILE_KEY,"PF2E"],[DND_RANGE_TOKEN_PROFILE_KEY,"DND5E"]] as const){if(m[key]!=null){if(!record(m[key]))throw Error("invalid");m[key]=readRangeTokenProfile(m,system);}}
 }
 for(const [key,value] of Object.entries(backup.local)){
   if(value===null)continue;
   if(key===ambienceLibraryKey(ctx.roomId)){backup.local[key]=parseAmbienceLibrary(value);}
   else if(key===eventLibraryKey(ctx.roomId)){backup.local[key]=parseEventLibrary(value);}
   else if(key===reachLibraryKey(ctx.roomId)){backup.local[key]=normalizeReachLibraryDocument(value);}
   else if(key===notesKey){backup.local[key]=normalizePrivateNotes(value);}
   else if(key===statsPresetKey(ctx.roomId)){backup.local[key]=normalizePresetDocument(value);}
   else if(key===STORAGE_KEYS.STAT_TRACKER_STATE){if(record(value)&&Array.isArray(value.tokens))for(const token of value.tokens)if(record(token))assertConditionTextReferences(token.conditions,combined);backup.local[key]=validateStats(value);}
   else if(key===orderStorageKey(ctx.roomId)){backup.local[key]=normalizeOrders(value);}
   else if(key===lifeStorageKey(ctx.roomId)){backup.local[key]=normalizeLifeRegister(value);}
   else if(key===bookingStorageKey(ctx.roomId)){backup.local[key]=normalizeBookingRegister(value);}
   else if(key===tavernStorageKey(ctx.roomId)){backup.local[key]=normalizeTavernLibrary(value);}
   else if(key===STORAGE_KEYS.INITIATIVE_FALLBACK_STATE){backup.local[key]=normalizeEncounter(value);}
   else if(key===STORAGE_KEYS.PREFERENCES){if(!record(value)||!isLanguagePreference(value.language)||!isGameSystemPreference(value.gameSystem)||!record(value.moduleStates))throw Error("invalid");backup.local[key]={...value,moduleSchemaVersion:3};}
   else if(key.startsWith("tgm-calendar.project.")){const result=sanitizeCalendarProject(value);if(!result.ok)throw Error("invalid");backup.local[key]=result.project;}
   else if(key==="tgm-loot-tables-pf2e"||key==="tgm-loot-tables-dnd5e")validateLootTables(value,key.endsWith("pf2e")?"PF2E":"DND5E");
   else if(key.includes("/ui-v1/")){if(!["boolean","string","number"].includes(typeof value))throw Error("invalid");}
   else if(!record(value))throw Error("invalid");
 }
 if(scope==="all"){
  const effective=(key:string)=>Object.prototype.hasOwnProperty.call(backup.local,key)?backup.local[key]:JSON.parse(localStorage.getItem(key)??"null");
  const lib=normalizeTavernLibrary(effective(tavernStorageKey(ctx.roomId))??emptyTavernLibrary());
  const stays=normalizeBookingRegister(effective(bookingStorageKey(ctx.roomId))??emptyBookingRegister());
  const life=normalizeLifeRegister(effective(lifeStorageKey(ctx.roomId))??emptyLifeRegister());
  const ids=new Set(lib.establishments.map(t=>t.id));
  if(life.establishments.some(e=>!ids.has(e.tavernId)&&(e.people.length||e.rumors.length||e.events?.length||e.contests?.length)))throw Error("invalid");
  if(stays.bookings.length){
   const calendar=effective(calendarStorageKey(ctx.roomId));
   const clock=calendar==null?null:normalizeCampaignClock(calendar);
   try{assertCatalogBookings(lib,stays,clock);}catch{throw Error("invalid");}
  }
 }
 if(OBR.isAvailable)planRoomWrite(ctx.room,Object.fromEntries(Object.entries(backup.room).map(([k,v])=>[k,v===null?undefined:v])));
 return {backup:clean(backup),ctx};
}
let restoreQueue:Promise<unknown>=Promise.resolve();
export function restoreBackup(raw:unknown,scope:BackupScope):Promise<Backup>{
 const roomId=OBR.isAvailable?OBR.room.id:"local-dev";
 const work=()=>scope==="all"?withTavernLock(roomId,()=>restoreInternal(raw,scope)):restoreInternal(raw,scope);
 const run=()=>typeof navigator!=="undefined"&&navigator.locks?navigator.locks.request(backupLockName(roomId),work):work();
 const next=restoreQueue.catch(()=>undefined).then(run);restoreQueue=next;return next;
}
async function restoreInternal(raw:unknown,scope:BackupScope){
 const guard=backupGuard();
 try{
 await guard.check();
 const {backup}=await prepareRestore(raw,scope);
 await guard.check();
 const previous=await collectBackup(scope);
 await guard.check();
 assertBackupTarget(backup,previous.roomId,previous.gameSystem,previous.sceneAnchors);
 // Commit a durable local checkpoint before any scene or room mutation.
 const recovery=await saveCheckpoint(previous,{kind:"pre-import",recovery:"pending"});
 let started=false;
 try{
 downloadBackup(previous,"-before-import");
 // Recheck identity/role just before any writes. Room/scene changes cancel import.
 await guard.check();
 const fresh=await context();
 await guard.check();
 const freshAnchors=fresh.items.filter(anchor).map(i=>i.id);
 assertBackupTarget(backup,fresh.roomId,fresh.gameSystem,freshAnchors);
 assertBackupTarget(previous,fresh.roomId,fresh.gameSystem,freshAnchors);
 if(isCombatActive(await readInitiativeState()))throw Error("activeCombat");
 await guard.check();
 if(fresh.sceneReady&&Object.keys(backup.scene).length){const meta=await OBR.scene.getMetadata();await guard.check();validateEnvironmentScene(backup.scene,fresh.items.filter(isSupportedTacticalTokenItem).map(i=>i.id),fresh.items.filter(isSupportedLightShape).map(i=>i.id),fresh.items.filter(i=>i.type==="IMAGE"&&i.layer==="MAP").map(i=>i.id));const merged={...meta,...backup.scene};for(const [k,v] of Object.entries(backup.scene))if(v===null)delete merged[k];if(jsonBytes(merged)>256000)throw Error("roomQuota");}
 if(OBR.isAvailable)planRoomWrite(fresh.room,Object.fromEntries(Object.entries(backup.room).map(([k,v])=>[k,v===null?undefined:v])));
 started=true;
 const tavernKeys=[tavernStorageKey(fresh.roomId),bookingStorageKey(fresh.roomId),lifeStorageKey(fresh.roomId),orderStorageKey(fresh.roomId)];
 const tavernChanges=new Map<string,string|null>();
 const oldTavernMenu=scope==="all"?readMenu(fresh.roomId,"host"):null,oldContest=scope==="all"?readGameHost(fresh.roomId):undefined,oldActive=scope==="all"?localStorage.getItem(tavernActiveKey(fresh.roomId)):null;
 if(scope==="all"&&tavernKeys.some(k=>Object.prototype.hasOwnProperty.call(backup.local,k))){
  for(const key of tavernKeys)if(Object.prototype.hasOwnProperty.call(backup.local,key)){const value=backup.local[key];tavernChanges.set(key,value===null?null:JSON.stringify(value));}
  tavernChanges.set("fr.quentin.tactical-gm-suite/tavern-live/"+fresh.roomId+"/host",null);
  tavernChanges.set("fr.quentin.tactical-gm-suite/tavern-game-live/"+fresh.roomId+"/host",null);
  tavernChanges.set(grantKey(fresh.roomId),null);
  tavernChanges.set(tavernActiveKey(fresh.roomId),null);
 }
 const presetKey=statsPresetKey(fresh.roomId),notesKey=privateNotesKey(fresh.roomId),reachKey=reachLibraryKey(fresh.roomId);
 if(OBR.isAvailable&&Object.prototype.hasOwnProperty.call(backup.local,reachKey)){await guard.check();await restoreLocalReachLibrary(fresh.roomId,backup.local[reachKey]);}
 if(Object.prototype.hasOwnProperty.call(backup.local,notesKey)&&OBR.isAvailable){await guard.check();await restorePrivateNotes(fresh.roomId,backup.local[notesKey]);}
 if(Object.prototype.hasOwnProperty.call(backup.local,presetKey)){await guard.check();await restoreLocalPresets(fresh.roomId,backup.local[presetKey]);}
 await guard.check();
 if(OBR.isAvailable){
   if(backup.tokens.length){
     const byId=new Map(backup.tokens.map(t=>[t.id,t]));
     const dirty=fresh.items.filter(i=>byId.has(i.id)).filter(i=>{const t=byId.get(i.id)!;return Object.entries(t.metadata).some(([k,v])=>JSON.stringify(i.metadata[k]??null)!==JSON.stringify(v))||(t.visible!==undefined&&t.visible!==i.visible);});
     if(dirty.length){await guard.check();await OBR.scene.items.updateItems(dirty.map(i=>i.id),drafts=>{guard.assertCurrent();for(const item of drafts){const t=byId.get(item.id)!;for(const [k,v] of Object.entries(t.metadata)){if(v===null)delete item.metadata[k];else item.metadata[k]=v;}if(t.visible!==undefined)item.visible=t.visible;}});guard.assertCurrent();}
   }
   if(Object.keys(backup.scene).length){await guard.check();await OBR.scene.setMetadata(Object.fromEntries(Object.entries(backup.scene).map(([k,v])=>[k,v===null?undefined:k===ARCHITECTURE_KEY?architectureWireRecord(parseArchitecture(v)!):v])));guard.assertCurrent();}
   if(Object.keys(backup.room).length){
    await guard.check();
    await updateRoomMetadata(()=>{
     return Object.fromEntries(Object.entries(backup.room).map(([k,v])=>[k,v===null?undefined:v]));
    },guard.assertCurrent);
   }
 }
 for(const [key,value] of Object.entries(backup.local)){
   if(key===presetKey||key===notesKey||key===reachKey||tavernChanges.has(key))continue;
   await guard.check();
   const lootSystem=LOOT_SYSTEMS.find(system=>lootLegacyKey(system)===key);
   if(lootSystem){await restoreLootLibrary(lootSystem,fresh.roomId,value);continue;}
   if(key.startsWith("tgm-calendar.project.")&&value!==null){const checked=sanitizeCalendarProject(value);if(!checked.ok)throw Error("invalid");const result=saveCalendarProject(checked.project,key);if(!result.ok)throw Error("storage");}
   else if(value===null)localStorage.removeItem(key);
   else localStorage.setItem(key,JSON.stringify(value));
 }
 await guard.check();
 if(tavernChanges.size){
  commitLocalChanges(localStorage,tavernChanges);window.dispatchEvent(new Event(LIVE_EVENT));window.dispatchEvent(new Event(GAME_EVENT));
  if(OBR.isAvailable){try{await guard.check();const host=await OBR.player.getConnectionId();await guard.check();const tasks:Promise<void>[]=[];
   if(oldTavernMenu?.host===host&&oldTavernMenu.expiresAt>Date.now())tasks.push(sendTavern({v:1,type:"close",room:fresh.roomId,host,session:oldTavernMenu.session,expiresAt:oldTavernMenu.expiresAt}));
   if(oldContest?.host===host&&oldContest.expiresAt>Date.now())tasks.push(notifyClosedContest(oldContest));
   if(oldActive)tasks.push(stopTavernAmbience(fresh.roomId));
   const results=await Promise.allSettled(tasks);if(results.some(r=>r.status==="rejected"))console.warn("[Tavern restore] Remote closure incomplete");
  }catch(error){console.warn("[Tavern restore] Remote closure",error);}}
 }
 await setRecoveryStatus(previous.roomId,recovery.id,"complete");
 return backup;
 }catch(error){
  // The checkpoint is durable and pinned even if recording failure fails.
  // Never perform an unattended rollback across room/scene changes.
  await setRecoveryStatus(previous.roomId,recovery.id,started?"failed":"complete").catch(()=>undefined);
  throw error;
 }
 }finally{guard.dispose();}
}
