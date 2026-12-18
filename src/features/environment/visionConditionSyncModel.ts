import {effectiveVisionProfile,type VisionConditionRef} from "./visionConditionModel.ts";
import type {VisionProfile} from "./visionProfileModel.ts";
import type {VisionSystem} from "./environmentModel.ts";

type Source={id:string;name:string;visible:boolean;configured:boolean;profile:VisionProfile;conditions:VisionConditionRef[];assignment?:{playerId?:string}};
export function conditionVisionRows(tokens:readonly Source[],system:VisionSystem){
 return tokens.flatMap(token=>{
  const {effective,state,temporaryActive}=effectiveVisionProfile(token.profile,token.conditions,system);
  if(!token.configured&&!token.assignment?.playerId&&!state.ids.length&&!temporaryActive)return [];
  const status=effective.blinded?"blind":state.dazzled?"dazzled":"clear";
  return [{id:token.id,name:token.name,visible:token.visible,baseSense:token.profile.sense,sense:effective.sense,status,temporaryActive,temporaryLinked:!!token.profile.temporary?.conditionInstanceId,ids:state.ids} as const];
 }).sort((a,b)=>Number(b.status==="blind")-Number(a.status==="blind")||Number(b.status==="dazzled")-Number(a.status==="dazzled")||Number(b.temporaryActive)-Number(a.temporaryActive)||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
}
// Drop obsolete confirmations instead of reviving them when A -> B -> A.
export function retainVisionChecks<T>(previous:Record<string,{key:string;checks:T[]}>,current:ReadonlyMap<string,string>){
 const entries=Object.entries(previous).filter(([id,value])=>current.get(id)===value.key);
 return entries.length===Object.keys(previous).length?previous:Object.fromEntries(entries);
}
