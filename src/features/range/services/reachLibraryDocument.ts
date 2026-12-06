import {normalizeReachLibrary,type ReachCategory} from "./reachModel.ts";
export const reachLibraryKey=(roomId:string)=>"fr.quentin.tactical-gm-suite/reach-library/"+roomId;
export const reachLibrarySignal=(roomId:string)=>"fr.quentin.tactical-gm-suite/reach-library-revision/"+roomId;
export type ReachLibraryDocument={version:1;reachCategories:ReachCategory[];dndReachCategories:ReachCategory[]};
export const reachLibraryField=(system:string)=>system==="DND5E"?"dndReachCategories":"reachCategories";
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const own=(o:object,k:string)=>Object.prototype.hasOwnProperty.call(o,k);
function canonical(v:unknown):unknown{
 if(Array.isArray(v))return v.map(canonical);
 if(record(v))return Object.fromEntries(Object.entries(v).filter(([,x])=>x!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,canonical(x)]));
 return v;
}
const equal=(a:unknown,b:unknown)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
export function checkedReachCategories(raw:unknown):ReachCategory[]{
 // The previous writer persisted normalized entries. Refuse malformed or
 // lossy input rather than silently deleting it when removing room data.
 if(!Array.isArray(raw))throw Error("reachLibraryInvalid");
 const result=normalizeReachLibrary(raw);
 if(!equal(raw,result))throw Error("reachLibraryInvalid");
 return result;
}
export function normalizeReachLibraryDocument(raw:unknown):ReachLibraryDocument{
 if(!record(raw)||raw.version!==1)throw Error("reachLibraryInvalid");
 return {version:1,reachCategories:checkedReachCategories(raw.reachCategories),dndReachCategories:checkedReachCategories(raw.dndReachCategories)};
}
export function hasLegacyReachLibrary(raw:unknown){
 return record(raw)&&(own(raw,"reachCategories")||own(raw,"dndReachCategories"));
}
export function hasReachLibraryMarker(raw:unknown){return record(raw)&&raw.reachLibraryLocalVersion===1;}
export function reachDocumentFromLegacy(raw:unknown):ReachLibraryDocument{
 const value=record(raw)?raw:{};
 return {version:1,reachCategories:own(value,"reachCategories")?checkedReachCategories(value.reachCategories):[],dndReachCategories:own(value,"dndReachCategories")?checkedReachCategories(value.dndReachCategories):[]};
}
export function ensureReachLibraryDocument(existing:unknown,raw:unknown):ReachLibraryDocument{
 if(existing===undefined){
  if(hasReachLibraryMarker(raw))throw Error("reachLibraryMissing");
  return reachDocumentFromLegacy(raw);
 }
 const doc=normalizeReachLibraryDocument(existing);
 if(record(raw))for(const field of ["reachCategories","dndReachCategories"] as const){
  if(own(raw,field)&&!equal(checkedReachCategories(raw[field]),doc[field]))throw Error("reachLibraryConflict");
 }
 return doc;
}
export function compactReachRoom(raw:unknown,doc:ReachLibraryDocument):Record<string,unknown>{
 ensureReachLibraryDocument(doc,raw);
 const {reachCategories:_pf,dndReachCategories:_dnd,...rest}=record(raw)?raw:{};
 return {...rest,reachLibraryLocalVersion:1};
}
// Old backups may contain one or both catalogs. They can be converted without
// republishing their contents. An explicitly missing local document is not a
// request to erase an existing catalog.
export function prepareReachLibraryRestore(raw:unknown,local:unknown,currentRoom:unknown){
 const doc=local!=null?normalizeReachLibraryDocument(local):hasLegacyReachLibrary(raw)?reachDocumentFromLegacy(raw):undefined;
 if(doc)return {document:doc,room:compactReachRoom(raw,doc)};
 if(hasReachLibraryMarker(raw))throw Error("reachLibraryMissing");
 if(hasLegacyReachLibrary(currentRoom)){
  const previous=currentRoom as Record<string,unknown>,rest=record(raw)?raw:{};
  return {document:undefined,room:{...rest,...(own(previous,"reachCategories")?{reachCategories:previous.reachCategories}:{}),...(own(previous,"dndReachCategories")?{dndReachCategories:previous.dndReachCategories}:{}),...(hasReachLibraryMarker(previous)?{reachLibraryLocalVersion:1}:{})}};
 }
 if(hasReachLibraryMarker(currentRoom)){
  const rest=record(raw)?raw:{};
  return {document:undefined,room:{...rest,reachLibraryLocalVersion:1}};
 }
 return {document:undefined,room:raw};
}
