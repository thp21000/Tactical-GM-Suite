// Store item IDs only, never scene geometry or token names.
// IDs not present in the currently loaded scene are ignored.
const MAX_TARGETS=64;
function isId(value:unknown):value is string {
  return typeof value==="string"&&value.length>0&&value.length<=128;
}
export function normalizeRangeSelection(ids:unknown):string[]{
  if(!Array.isArray(ids))return [];
  const result:string[]=[];
  for(const id of ids){
    if(isId(id)&&!result.includes(id)){
      const next=[...result,id];
      if(next.length>MAX_TARGETS||JSON.stringify(next).length>4096)break;
      result.push(id);
    }
  }
  return result;
}
export function decodeRangeSelection(raw:string):string[]{
  try{return normalizeRangeSelection(JSON.parse(raw));}catch{return [];}
}
export function encodeRangeSelection(ids:unknown):string{
  return JSON.stringify(normalizeRangeSelection(ids));
}
export function currentRangeSelection<T extends {id:string}>(items:readonly T[],originId:string,targets:readonly string[]){
  const byId=new Map(items.map(item=>[item.id,item]));
  const origin=byId.get(originId);
  const selected=targets.flatMap(id=>{const item=byId.get(id);return item&&id!==originId?[item]:[];});
  return {origin,targets:selected};
}
