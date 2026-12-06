import {normalizeEncounter} from "./initiativeEncounter.ts";

type RecordValue=Record<string,unknown>;
// Keep the existing room schema and every combat-relevant override.
// normalizeEncounter already supplies these exact defaults on read.
export function compactInitiativeState(raw:unknown):RecordValue{
 // Reject invalid encounters before any migration or backup restore.
 normalizeEncounter(raw);
 const state=raw as RecordValue&{participants:RecordValue[]};
 return {...state,participants:state.participants.map(participant=>{
  const next={...participant};
  if(next.isActive===true)delete next.isActive;
  if(next.isDefeated===false)delete next.isDefeated;
  if(next.isHiddenFromPlayers===false)delete next.isHiddenFromPlayers;
  if(Array.isArray(next.conditions)&&next.conditions.length===0)delete next.conditions;
  return next;
 })};
}
function canonical(value:unknown):unknown{
 if(Array.isArray(value))return value.map(canonical);
 if(value!==null&&typeof value==="object")return Object.fromEntries(Object.entries(value).filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonical(v)]));
 return value;
}
// A change of property order or sparse storage is not a new turn.
export function initiativeStateSignature(state:unknown):string{
 return JSON.stringify(canonical(state));
}
export function planInitiativeCompaction(raw:unknown):RecordValue|undefined{
 if(raw==null)return undefined;
 const next=compactInitiativeState(raw);
 return JSON.stringify(raw)===JSON.stringify(next)?undefined:next;
}
