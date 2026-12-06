// Stable comparison ignores the room envelope timestamp, not tracker values or
// individual profile timestamps. Object key order and omitted undefined fields
// must not cause another publication.
function canonical(value:unknown):unknown{
 if(Array.isArray(value))return value.map(canonical);
 if(value&&typeof value==="object")return Object.fromEntries(Object.entries(value).filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonical(v)]));
 return value;
}
export function roomStatsSignature(value:unknown):string{
 if(!value||typeof value!=="object")return JSON.stringify(value??null);
 const {updatedAt,...rest}=value as Record<string,unknown>;
 return JSON.stringify(canonical(rest));
}
export function shouldPublishStats(current:unknown,next:unknown):boolean{
 return roomStatsSignature(current)!==roomStatsSignature(next);
}
