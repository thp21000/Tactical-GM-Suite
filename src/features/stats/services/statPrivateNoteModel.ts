import type {StatTrackedToken} from "../statTypes";
const prefix="fr.quentin.tactical-gm-suite/";
export const PRIVATE_NOTE_KEY=prefix+"stats-private-note";
export const privateNotesKey=(roomId:string)=>prefix+"stats-private-notes/"+roomId;
export const privateNotesSignal=(roomId:string)=>prefix+"stats-private-notes-revision/"+roomId;
export const MAX_NOTE_CHARS=16000;
export type PrivateNoteRef={version:1;id:string};
export type PrivateNotesDocument={version:1;notes:Record<string,string>};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const validId=(v:unknown):v is string=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
export function readPrivateNoteRef(value:unknown):PrivateNoteRef|undefined{
 return record(value)&&value.version===1&&validId(value.id)?{version:1,id:value.id}:undefined;
}
export function normalizePrivateNotes(value:unknown):PrivateNotesDocument{
 if(!record(value)||value.version!==1||!record(value.notes))throw Error("privateNotesInvalid");
 const entries=Object.entries(value.notes);
 // Accept large legacy notes unchanged; new text has a separate editor limit.
 if(entries.some(([id,text])=>!validId(id)||typeof text!=="string"))throw Error("privateNotesInvalid");
 return {version:1,notes:Object.fromEntries(entries) as Record<string,string>};
}
export function mergePrivateNotes(current:PrivateNotesDocument|undefined,incoming:PrivateNotesDocument):PrivateNotesDocument{
 const notes={...(current?normalizePrivateNotes(current).notes:{})};
 for(const [id,text] of Object.entries(normalizePrivateNotes(incoming).notes)){
  if(Object.prototype.hasOwnProperty.call(notes,id)&&notes[id]!==text)throw Error("privateNotesConflict");
  notes[id]=text;
 }
 return {version:1,notes};
}
export function resolvePrivateNote(token:Pick<StatTrackedToken,"notes"|"privateNoteRef">,doc:PrivateNotesDocument|undefined){
 const legacy=token.notes??"";
 if(!token.privateNoteRef)return {text:legacy,status:legacy?"legacy":"ready"} as const;
 const value=doc?.notes[token.privateNoteRef.id];
 if(value===undefined)return {text:legacy,status:"missing"} as const;
 if(legacy&&legacy!==value)return {text:legacy,status:"conflict"} as const;
 return {text:value,status:"ready"} as const;
}
