import type {StatTokenCondition} from "../statTypes";
import {readPrivateNoteRef,type PrivateNotesDocument,type PrivateNoteRef} from "./statPrivateNoteModel.ts";
export type ConditionPrivateText={note?:string;source?:string};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
export function legacyConditionText(value:unknown):ConditionPrivateText|undefined{
 if(!record(value))return undefined;
 const note=typeof value.note==="string"?value.note:undefined,source=typeof value.source==="string"?value.source:undefined;
 return note!==undefined||source!==undefined?{note,source}:undefined;
}
export function encodeConditionText(value:ConditionPrivateText):string{
 return JSON.stringify({kind:"condition-text-v1",note:value.note,source:value.source});
}
export function decodeConditionText(value:unknown):ConditionPrivateText|undefined{
 if(typeof value!=="string")return undefined;
 try{
  const v:unknown=JSON.parse(value);
  if(!record(v)||v.kind!=="condition-text-v1"||v.note!==undefined&&typeof v.note!=="string"||v.source!==undefined&&typeof v.source!=="string")return undefined;
  return legacyConditionText(v);
 }catch{return undefined;}
}
export function resolveConditionText(condition:StatTokenCondition,doc:PrivateNotesDocument|undefined){
 const legacy=legacyConditionText(condition);
 if(!condition.privateTextRef)return {text:legacy,status:legacy?"legacy":"ready"} as const;
 const text=decodeConditionText(doc?.notes[condition.privateTextRef.id]);
 if(!text)return {text:legacy,status:"missing"} as const;
 if(legacy&&encodeConditionText(legacy)!==encodeConditionText(text))return {text:legacy,status:"conflict"} as const;
 return {text,status:"ready"} as const;
}
// Existing local reference wins over an older UI copy of the same condition.
// Do not attach references from another condition or replay migrated text.
export function preserveConditionTextReferences(next:StatTokenCondition[],current:StatTokenCondition[]|undefined):StatTokenCondition[]{
 const byId=new Map(current?.map(c=>[c.id,c])??[]);
 return next.map(c=>{
  const prior=byId.get(c.id);
  if(prior?.conditionId===c.conditionId&&prior.privateTextRef)return {...c,note:prior.note,source:prior.source,privateTextRef:prior.privateTextRef};
  if(c.privateTextRef)return {...c,note:undefined,source:undefined};
  return c;
 });
}
export type ConditionTextChange={id:string;conditionId:string;encoded:string;ref:PrivateNoteRef};
export function planConditionTextChanges(raw:unknown,knownIds:ReadonlySet<string>,newRef:()=>PrivateNoteRef):ConditionTextChange[]{
 if(!Array.isArray(raw))return [];
 const seen=new Set<string>(),duplicates=new Set<string>();
 for(const c of raw)if(record(c)&&typeof c.id==="string"){if(seen.has(c.id))duplicates.add(c.id);seen.add(c.id);}
 return raw.flatMap(c=>{
  if(!record(c)||typeof c.id!=="string"||typeof c.conditionId!=="string"||!knownIds.has(c.id)||duplicates.has(c.id)||c.privateTextRef!==undefined)return [];
  const text=legacyConditionText(c);
  return text?[{id:c.id,conditionId:c.conditionId,encoded:encodeConditionText(text),ref:newRef()}]:[];
 });
}
export function applyConditionTextChange(raw:unknown,change:ConditionTextChange):boolean{
 if(!record(raw)||raw.id!==change.id||raw.conditionId!==change.conditionId||raw.privateTextRef!==undefined)return false;
 const text=legacyConditionText(raw);
 if(!text||encodeConditionText(text)!==change.encoded)return false;
 delete raw.note;delete raw.source;raw.privateTextRef=change.ref;return true;
}
export function assertConditionTextReferences(raw:unknown,doc:PrivateNotesDocument|undefined){
 if(!Array.isArray(raw))return;
 for(const c of raw){
  if(!record(c)||c.privateTextRef===undefined)continue;
  const ref=readPrivateNoteRef(c.privateTextRef);
  if(!ref||!decodeConditionText(doc?.notes[ref.id]))throw Error("privateNotesInvalid");
 }
}
