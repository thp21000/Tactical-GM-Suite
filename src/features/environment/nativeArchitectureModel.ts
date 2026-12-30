import {reconcileIndexed} from "./nativeReconcileIndex.ts";
import {nativePlayerLightOwned} from "./nativePlayerOwnership.ts";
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
