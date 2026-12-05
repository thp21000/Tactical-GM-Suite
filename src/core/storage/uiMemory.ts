// UI-only state, scoped to this browser/origin. Never persist game values,
// pending mutations, confirmations, or permissions here.
export type UiValue=boolean|string|number;
export type UiStorage=Pick<Storage,"getItem"|"setItem">;
export const UI_MEMORY_PREFIX="fr.quentin.tactical-gm-suite/ui-v1/";
const MAX_STRING=4096;

export function isUiValue(value:unknown):value is UiValue {
  return typeof value==="boolean" || (typeof value==="string"&&value.length<=MAX_STRING) ||
    (typeof value==="number"&&Number.isFinite(value));
}
export function normalizeScrollTop(value:unknown):number {
  return typeof value==="number"&&Number.isFinite(value)?Math.min(10000000,Math.max(0,value)):0;
}
export function uiScrollKey(route:string,view:string):string {
  return "scroll/"+encodeURIComponent(route)+"/"+encodeURIComponent(view);
}
export function uiEntityKey(section:string,...ids:string[]):string {
  return section+"/"+ids.map(encodeURIComponent).join("/");
}
export function createUiMemory(getStorage:()=>UiStorage|undefined){
  const cache=new Map<string,UiValue|undefined>();
  const listeners=new Map<string,Set<()=>void>>();
  const read=(key:string):UiValue|undefined=>{
    if(cache.has(key))return cache.get(key);
    let value:unknown;
    try{const raw=getStorage()?.getItem(UI_MEMORY_PREFIX+key);value=raw==null?undefined:JSON.parse(raw);}
    catch{value=undefined;}
    const valid=isUiValue(value)?value:undefined;
    cache.set(key,valid);
    return valid;
  };
  const write=(key:string,value:UiValue):void=>{
    if(!isUiValue(value)||Object.is(read(key),value))return;
    cache.set(key,value);
    try{getStorage()?.setItem(UI_MEMORY_PREFIX+key,JSON.stringify(value));}catch{/* in-memory fallback */}
    listeners.get(key)?.forEach(listener=>listener());
  };
  const subscribe=(key:string,listener:()=>void):(()=>void)=>{
    const set=listeners.get(key)??new Set<()=>void>();
    set.add(listener);listeners.set(key,set);
    return()=>{set.delete(listener);if(!set.size)listeners.delete(key);};
  };
  return {read,write,subscribe};
}
export const uiMemory=createUiMemory(()=>typeof window==="undefined"?undefined:window.localStorage);
