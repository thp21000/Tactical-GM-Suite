import {DEFAULT_TOKEN_NAME_SETTINGS} from "./statTokenNameSettings.ts";
import {DEFAULT_TOKEN_SOUND_POLICY} from "./statTokenSoundSettings.ts";

type RecordValue=Record<string,unknown>;
const record=(v:unknown):v is RecordValue=>!!v&&typeof v==="object"&&!Array.isArray(v);
const defaults=(v:RecordValue,values:RecordValue)=>{
 const next={...v};
 for(const [key,value] of Object.entries(values))if(next[key]===value)delete next[key];
 return next;
};
const canonical=(v:unknown):unknown=>{
 if(Array.isArray(v))return v.map(canonical);
 if(record(v))return Object.fromEntries(Object.entries(v).filter(([,x])=>x!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,canonical(x)]));
 return v;
};
const equal=(a:unknown,b:unknown)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const trackerDefaults={semanticRole:"none",showTitleOnToken:true,soundOnValueChange:true};
const conditionDefaults={showOnToken:true,tokenDisplayMode:"icon",tokenDisplayPriority:50,visibility:"public",isExplicit:true};
// Only omit fields whose readers explicitly restore the same defaults.
function compactProfile(value:RecordValue):RecordValue{
 const next=defaults(value,{isTracked:true});
 if(Array.isArray(next.trackers))next.trackers=next.trackers.map(t=>record(t)?defaults(t,trackerDefaults):t);
 if(Array.isArray(next.conditions))next.conditions=next.conditions.map(c=>record(c)?defaults(c,conditionDefaults):c);
 return next;
}
export type StatSceneProof={itemId:string;link:unknown};
const time=(v:unknown)=>typeof v==="string"?Date.parse(v):NaN;
const validProfile=(v:RecordValue)=>typeof v.name==="string"&&typeof v.tokenType==="string"&&Number.isFinite(time(v.createdAt))&&Number.isFinite(time(v.updatedAt))&&Array.isArray(v.trackers)&&v.trackers.every(t=>record(t)&&typeof t.id==="string"&&typeof t.name==="string"&&typeof t.visualType==="string"&&typeof t.iconId==="string")&&Array.isArray(v.conditions)&&v.conditions.every(c=>record(c)&&typeof c.id==="string"&&typeof c.conditionId==="string");
function verifiedCopy(token:RecordValue,proof:StatSceneProof|undefined):boolean{
 if(typeof token.id!=="string"||!token.id||!proof||proof.itemId!==token.sourceItemId||!record(proof.link)||!validProfile(token))return false;
 const link=proof.link,profile=link.profile;
 if(link.kind!=="stats-token-link"||link.tokenId!==token.id||(link.tracked!==undefined&&typeof link.tracked!=="boolean")||!record(profile)||profile.version!==1||!validProfile(profile))return false;
 if(time(profile.updatedAt)<time(token.updatedAt))return false;
 // Exact content proof, not merely a timestamp or a matching ID.
 // Unknown fields, changed tracker values, notes and condition references
 // are retained as a fallback whenever the two copies differ.
 const {id:_id,sourceItemId:_source,isItemMetadataSynced:_synced,updatedAt:_roomTime,...roomProfile}=token;
 const {version:_version,updatedAt:_itemTime,...itemProfile}=profile;
 const comparable=(v:RecordValue)=>defaults(compactProfile(v),{showNameOnToken:false});
 return equal(comparable(roomProfile),comparable({...itemProfile,isTracked:link.tracked!==false}));
}
export function roomStatsSourceIds(raw:unknown):string[]{
 if(!record(raw)||!Array.isArray(raw.tokens))return [];
 return [...new Set(raw.tokens.flatMap(token=>record(token)&&typeof token.sourceItemId==="string"&&token.sourceItemId?[token.sourceItemId]:[]))];
}
// No changes to groups, timestamps, IDs, presets or unverified profiles.
// The existing envelope and reader remain compatible with older releases.
export function compactRoomStatsState(raw:unknown,proofs:readonly StatSceneProof[]=[]):unknown{
 if(!record(raw)||!Array.isArray(raw.tokens)||!Array.isArray(raw.groups))return raw;
 const byItem=new Map(proofs.map(p=>[p.itemId,p]));
 const next={...raw,tokens:raw.tokens.flatMap(token=>{
  if(!record(token))return [token];
  if(typeof token.sourceItemId==="string"&&verifiedCopy(token,byItem.get(token.sourceItemId)))return [];
  return [compactProfile(token)];
 })} as RecordValue;
 delete next.selectedTokenId;
 return equal(raw,next)?raw:next;
}
// Version 1/2 readers already restore missing settings. Preserve unknown
// fields and do not rewrite a future version.
export function compactStatRoomSettings(raw:unknown):unknown{
 if(!record(raw)||(raw.version!==undefined&&raw.version!==1&&raw.version!==2))return raw;
 const next=defaults(raw,{allowPlayerConditions:false,tokenStatsPosition:"top",...DEFAULT_TOKEN_NAME_SETTINGS});
 if(record(next.soundByTokenType)){
  const sound=defaults(next.soundByTokenType,DEFAULT_TOKEN_SOUND_POLICY);
  if(Object.keys(sound).length)next.soundByTokenType=sound;
  else delete next.soundByTokenType;
 }
 return equal(raw,next)?raw:next;
}
