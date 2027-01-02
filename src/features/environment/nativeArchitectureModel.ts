import {reconcileIndexed} from "./nativeReconcileIndex.ts";
import {nativePlayerLightOwned,nativePlayerOwned,nativeEmitterOwned,NATIVE_PLAYER_OWNER} from "./nativePlayerOwnership.ts";
import {elevationOf} from "./architectureElevationModel.ts";
import {obstacleSight,sightPoints,type ArchitectureScene,type WallPoint} from "./architectureModel.ts";
import {hasRenderedVisionProvider,SMOKE_PREFIX,type ProviderItem} from "./visionProviderModel.ts";
import {nativePilotOwned} from "./nativeVisionPilotModel.ts";
export const NATIVE_WALL_OWNER="fr.quentin.tactical-gm-suite/environment/nativeWall";
export const NATIVE_WALL_STATUS="fr.quentin.tactical-gm-suite/environment/nativeWallStatus";
export type NativeWallPlan={id:string;position:WallPoint;points:WallPoint[];doubleSided:boolean;blocking:boolean;visible:boolean;zIndex:number;signature:string};
export type NativeArchitectureStatus="off"|"unknown"|"external"|"smoke"|"foreign"|"active"|"error";
export function nativeWallOwned(i:{type:string;metadata:Record<string,unknown>}){
 return i.type==="WALL"&&typeof i.metadata[NATIVE_WALL_OWNER]==="string";
}
export function nativeArchitectureGate(input:{enabled:boolean;external:boolean;meta:Record<string,unknown>;shared:readonly ProviderItem[];local:readonly ProviderItem[]|null}):NativeArchitectureStatus{
 if(!input.enabled)return "off";
 if(input.external)return "external";
 if(input.local===null)return "unknown";
 if(hasRenderedVisionProvider(SMOKE_PREFIX,input.shared,input.local))return "smoke";
 if([...input.shared,...input.local].some(i=>i.type==="WALL"&&!nativeWallOwned(i)||i.type==="LIGHT"&&!nativePilotOwned(i)&&!nativePlayerLightOwned(i)))return "foreign";
 return "active";
}
// A transparent blocking line uses the same hidden native WALL pattern as
// Smoke windows. The independent GM movement sweep remains a fallback.
export function planNativeWalls(state:ArchitectureScene):NativeWallPlan[]{
 if(!state.native)return [];
 return state.paths.filter(p=>p.enabled&&!p.open&&(obstacleSight(p)!=="none"||state.collisions!==false&&p.collision)).map(p=>{
  const source=sightPoints(p),position=source[0],points=source.map(v=>({x:v.x-position.x,y:v.y-position.y}));
  if(p.closed)points.push({x:0,y:0});
  const data={id:p.id,position,points,doubleSided:obstacleSight(p)==="both",blocking:state.collisions!==false&&p.collision,visible:obstacleSight(p)!=="none",zIndex:elevationOf(p)};
  return {...data,signature:JSON.stringify(data)};
 });
}
export type NativeWallObserved=ProviderItem&{position?:WallPoint;points?:WallPoint[];doubleSided?:boolean;blocking?:boolean;visible?:boolean;rotation?:number;scale?:WallPoint;zIndex?:number};
export function nativeWallMatches(item:NativeWallObserved,plan:NativeWallPlan){
 return nativeWallOwned(item)&&item.metadata[NATIVE_WALL_OWNER]===plan.signature&&item.layer==="FOG"&&item.visible===plan.visible&&item.rotation===0&&item.zIndex===plan.zIndex&&item.scale?.x===1&&item.scale?.y===1&&item.position?.x===plan.position.x&&item.position?.y===plan.position.y&&JSON.stringify(item.points)===JSON.stringify(plan.points)&&item.doubleSided===plan.doubleSided&&item.blocking===plan.blocking;
}
export function reconcileNativeWalls(existing:readonly NativeWallObserved[],plans:readonly NativeWallPlan[]){
 return reconcileIndexed(existing,plans,NATIVE_WALL_OWNER,nativeWallOwned,nativeWallMatches);
}

// Only ordinary open/close transitions are eligible. Configuration changes,
// edits, missing walls and malformed previous states keep the full reset.
export function doorStateChange(previous:ArchitectureScene,next:ArchitectureScene){
 if(!previous.native||!next.native||previous.paths.length!==next.paths.length)return false;
 const {paths:a,...old}=previous,{paths:b,...fresh}=next;
 if(JSON.stringify(old)!==JSON.stringify(fresh))return false;
 let changed=false;
 for(let i=0;i<a.length;i++){
  const {open:x,locked:l,...p}=a[i],{open:y,locked:m,...q}=b[i];
  if(JSON.stringify(p)!==JSON.stringify(q))return false;
  if(x!==y||l!==m){if(p.kind==="wall")return false;if(x!==y)changed=true;}
 }
 return changed;
}
// Direct lamp authorization now depends on room connectivity. Withdraw all
// lamp-dependent fog sources before the obstacle transition, including
// attached direct lamps and secondary emitters. Ordinary token observers
// retain their native attachments and get clipped by the native walls.
export function doorDependentVisual(i:NativeWallObserved&{attachedTo?:string}){
 if(nativeEmitterOwned(i))return true;
 if(!nativePlayerOwned(i))return false;
 try{let tag=JSON.parse(i.metadata[NATIVE_PLAYER_OWNER] as string);if(tag[0]==="gm-attached"&&typeof tag[1]==="string")tag=JSON.parse(tag[1]);
  if(["light-vision","extended-light-vision","moving-light-vision","fixed-lit","zone-lit"].includes(tag[0]))return true;
  return !i.attachedTo;
 }catch{return !i.attachedTo;}
}
export function verifiedDoorDelta(previous:ArchitectureScene|undefined,next:ArchitectureScene,local:readonly NativeWallObserved[]){
 if(!previous||!doorStateChange(previous,next))return null;
 const old=reconcileNativeWalls(local,planNativeWalls(previous));
 return old.add.length||old.remove.length?null:reconcileNativeWalls(local,planNativeWalls(next));
}
