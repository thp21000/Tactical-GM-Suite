import {SUITE_PREFIX} from "./roomBudget.ts";
export function isSuiteLocalKey(key:string){
 return key.startsWith(SUITE_PREFIX)||key.startsWith("tgm-calendar.")||key.startsWith("tgm-loot-tables-")||key.startsWith("tgm-loot-room-state:");
}
export function measureLocalStorage(storage:Pick<Storage,"length"|"key"|"getItem">){
 let bytes=0,keys=0;
 for(let i=0;i<storage.length;i++){
  const key=storage.key(i);if(!key||!isSuiteLocalKey(key))continue;
  const raw=storage.getItem(key);if(raw===null)continue;
  keys++;bytes+=new TextEncoder().encode(key+raw).byteLength;
 }
 return {bytes,keys};
}
