import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {modifyLocalDocument,readLocalDocument} from "../../../core/storage/localDatabase";
import {backupLockName} from "../../../core/backup/automaticBackup";
import {readStatTokenLinkMetadata,STAT_TOKEN_LINK_METADATA_KEY} from "./statTokenSceneLinks";
import {isSupportedStatTokenItem} from "./statTokenEligibility";
import {PRIVATE_NOTE_KEY,privateNotesKey,privateNotesSignal,readPrivateNoteRef,normalizePrivateNotes,mergePrivateNotes,MAX_NOTE_CHARS,type PrivateNotesDocument,type PrivateNoteRef} from "./statPrivateNoteModel";
import type {StatTrackedToken} from "../statTypes";
const notify=(roomId:string)=>{try{localStorage.setItem(privateNotesSignal(roomId),crypto.randomUUID());}catch(error){console.warn("[Stats notes signal]",error);}};
async function requireGm(roomId:string){
 if(!OBR.isAvailable||!OBR.isReady||OBR.room.id!==roomId||await OBR.player.getRole()!=="GM")throw Error("gmOnly");
}
export async function readStoredPrivateNotes(roomId:string):Promise<PrivateNotesDocument|undefined>{
 await requireGm(roomId);
 const raw=await readLocalDocument<unknown>(privateNotesKey(roomId));
 await requireGm(roomId);
 return raw===undefined?undefined:normalizePrivateNotes(raw);
}
export async function restorePrivateNotes(roomId:string,value:unknown){
 await requireGm(roomId);
 if(value===null)return;
 const incoming=normalizePrivateNotes(value);
 await modifyLocalDocument<PrivateNotesDocument>(privateNotesKey(roomId),current=>mergePrivateNotes(current,incoming));
 notify(roomId);
}
let queue:Promise<unknown>=Promise.resolve();
function serialized<T>(roomId:string,work:()=>Promise<T>):Promise<T>{
 const run=()=>navigator.locks?navigator.locks.request(backupLockName(roomId),work):work();
 const next=queue.catch(()=>undefined).then(run);queue=next;return next;
}
type Change={itemId:string;tokenId:string;legacy:string;oldRef:PrivateNoteRef|undefined;ref:PrivateNoteRef;text:string};
function rawNote(item:Item){return readStatTokenLinkMetadata(item)?.profile?.notes??"";}
function sameRef(a:PrivateNoteRef|undefined,b:PrivateNoteRef|undefined){return a?.id===b?.id;}
function newRef():PrivateNoteRef{return {version:1,id:crypto.randomUUID()};}
async function commitChanges(roomId:string,changes:Change[]){
 if(!changes.length)return;
 await requireGm(roomId);
 // Durable immutable records first; references are published only afterward.
 // On a partial SDK failure the local note is retained, never erased.
 await modifyLocalDocument<PrivateNotesDocument>(privateNotesKey(roomId),current=>mergePrivateNotes(current,{version:1,notes:Object.fromEntries(changes.map(c=>[c.ref.id,c.text]))}));
 notify(roomId);
 await requireGm(roomId);
 if(!await OBR.scene.isReady())throw Error("sceneMismatch");
 const byId=new Map(changes.map(c=>[c.itemId,c]));
 const applied=new Set<string>();
 await OBR.scene.items.updateItems(changes.map(c=>c.itemId),drafts=>{
  for(const item of drafts){
   const c=byId.get(item.id);if(!c||!isSupportedStatTokenItem(item))continue;
   const link=readStatTokenLinkMetadata(item);
   if(!link?.profile||link.tokenId!==c.tokenId||rawNote(item)!==c.legacy||!sameRef(readPrivateNoteRef(item.metadata[PRIVATE_NOTE_KEY]),c.oldRef))continue;
   // Modify only the note fields of the latest draft. Preserve simultaneous
   // changes to HP, conditions, assignment and all other metadata.
   const raw=item.metadata[STAT_TOKEN_LINK_METADATA_KEY] as {profile?:Record<string,unknown>};
   if(!raw?.profile)continue;
   delete raw.profile.notes;
   item.metadata[PRIVATE_NOTE_KEY]=c.ref;
   applied.add(item.id);
  }
 });
 if(applied.size!==changes.length)throw Error("privateNotesConflict");
}
export function savePrivateNote(token:StatTrackedToken,text:string):Promise<void>{
 const roomId=OBR.room.id;
 return serialized(roomId,async()=>{
  await requireGm(roomId);
  if(!token.sourceItemId||text.length>MAX_NOTE_CHARS||!await OBR.scene.isReady())throw Error("privateNotesInvalid");
  const [item]=await OBR.scene.items.getItems([token.sourceItemId]);
  if(!item||!isSupportedStatTokenItem(item))throw Error("sceneMismatch");
  const link=readStatTokenLinkMetadata(item),oldRef=readPrivateNoteRef(item.metadata[PRIVATE_NOTE_KEY]),legacy=rawNote(item);
  if(!link?.profile||link.tokenId!==token.id||!sameRef(oldRef,token.privateNoteRef)||legacy!==(token.notes??""))throw Error("privateNotesConflict");
  if(oldRef){
   const doc=await readStoredPrivateNotes(roomId);
   if(doc?.notes[oldRef.id]===undefined||legacy&&legacy!==doc.notes[oldRef.id])throw Error("privateNotesConflict");
   if(!legacy&&doc.notes[oldRef.id]===text)return;
  }else if(!legacy&&!text)return;
  await commitChanges(roomId,[{itemId:item.id,tokenId:token.id,legacy,oldRef,ref:newRef(),text}]);
 });
}
export function needsNoteMigration(item:Item){
 // Inspect raw metadata first, without normalizing every tracker on each scene notification.
 const raw=item.metadata[STAT_TOKEN_LINK_METADATA_KEY] as {profile?:{notes?:unknown}}|undefined;
 return typeof raw?.profile?.notes==="string"&&!!raw.profile.notes.trim()&&!readPrivateNoteRef(item.metadata[PRIVATE_NOTE_KEY])&&isSupportedStatTokenItem(item);
}
export function migrateScenePrivateNotes():Promise<void>{
 const roomId=OBR.room.id;
 return serialized(roomId,async()=>{
  await requireGm(roomId);
  if(!await OBR.scene.isReady())return;
  const items=await OBR.scene.items.getItems();
  const changes:Change[]=[];
  for(const item of items){
   if(!needsNoteMigration(item))continue;
   const link=readStatTokenLinkMetadata(item);if(!link?.profile)continue;
   const legacy=rawNote(item);
   changes.push({itemId:item.id,tokenId:link.tokenId,legacy,oldRef:undefined,ref:newRef(),text:legacy});
  }
  // Limit each SDK mutation batch; no polling and no writes when no legacy notes.
  for(let i=0;i<changes.length;i+=40)await commitChanges(roomId,changes.slice(i,i+40));
 });
}
