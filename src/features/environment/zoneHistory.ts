import type {ZoneScene} from "./zoneModel.ts";
export type ZoneHistoryEntry={before:ZoneScene;after:ZoneScene};
export function createZoneHistory(limit=20){
 let past:ZoneHistoryEntry[]=[],future:ZoneHistoryEntry[]=[];
 const equal=(a:ZoneScene,b:ZoneScene)=>JSON.stringify(a)===JSON.stringify(b);
 return {clear(){past=[];future=[];},record(before:ZoneScene,after:ZoneScene){if(equal(before,after))return;past.push({before:structuredClone(before),after:structuredClone(after)});if(past.length>limit)past.shift();future=[];},
  prepare(direction:"undo"|"redo",current:ZoneScene){
   const from=direction==="undo"?past:future,entry=from[from.length-1];
   if(!entry||!equal(current,direction==="undo"?entry.after:entry.before))return null;
   return {entry,value:structuredClone(direction==="undo"?entry.before:entry.after)};
  },
  accept(direction:"undo"|"redo",entry:ZoneHistoryEntry){const from=direction==="undo"?past:future,to=direction==="undo"?future:past;if(from[from.length-1]!==entry)return false;from.pop();to.push(entry);return true;}
 };
}
