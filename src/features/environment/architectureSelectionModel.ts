import {obstacleSight,parseWallPath,type ArchitectureScene,type WallPath,type SightDirection} from "./architectureModel.ts";
import {replaceObstacle,toggleObstacleDoor,toggleObstacleLock} from "./architectureEditModel.ts";
import {elevationOf} from "./architectureElevationModel.ts";
export const ARCHITECTURE_SELECT="fr.quentin.tactical-gm-suite/environment/architectureSelection";
export const ARCHITECTURE_SELECT_PATH=ARCHITECTURE_SELECT+"/path";
export const ARCHITECTURE_SELECT_PART=ARCHITECTURE_SELECT+"/part";
export const ARCHITECTURE_SELECT_STATE=ARCHITECTURE_SELECT+"/state";
export const ARCHITECTURE_SELECT_KIND=ARCHITECTURE_SELECT+"/kind";
export const ARCHITECTURE_SELECT_SIGHT=ARCHITECTURE_SELECT+"/sight";
export const ARCHITECTURE_SELECT_COLLISION=ARCHITECTURE_SELECT+"/collision";
export const ARCHITECTURE_SELECT_CONVERTIBLE=ARCHITECTURE_SELECT+"/convertible";
export const ARCHITECTURE_SELECT_SIGNATURE=ARCHITECTURE_SELECT+"/signature";
export const architectureSelectionOwned=(i:{type:string;metadata:Record<string,unknown>})=>(i.type==="CURVE"||i.type==="SHAPE")&&i.metadata[ARCHITECTURE_SELECT]===true;
export function openingState(p:WallPath){return !p.enabled?"disabled":p.open?"open":p.locked?"locked":"closed";}
export function architectureLineStyle(p:WallPath,editing:boolean){
 return {color:!p.enabled?"#85858a":p.open?"#65d6a5":p.kind==="door"?"#f3b35f":p.kind==="window"?"#78d8ef":"#000000",opacity:editing?.95:.52,dash:p.kind==="window"||p.open?[8,5]:[]};
}
export function architectureSelectionPlans(scene:ArchitectureScene){
 return scene.paths.flatMap(path=>{
  // Only the obstruction line is selectable. The local icon is not a proxy.
  const signature=JSON.stringify(path);
  const meta=(part:"line"|"icon")=>({[ARCHITECTURE_SELECT]:true,[ARCHITECTURE_SELECT_PATH]:path.id,[ARCHITECTURE_SELECT_PART]:part,[ARCHITECTURE_SELECT_STATE]:openingState(path),[ARCHITECTURE_SELECT_KIND]:path.kind,[ARCHITECTURE_SELECT_SIGHT]:obstacleSight(path),[ARCHITECTURE_SELECT_COLLISION]:path.collision,[ARCHITECTURE_SELECT_CONVERTIBLE]:!path.closed&&path.points.length===2,[ARCHITECTURE_SELECT_SIGNATURE]:signature});
  const position=path.points[0],points=path.points.map(p=>({x:p.x-position.x,y:p.y-position.y}));
  return [{part:"line" as const,path,position,points,radius:0,metadata:meta("line")}];
 });
}
export type ArchitectureSelectionPlan=ReturnType<typeof architectureSelectionPlans>[number];
export type ArchitectureCommand="toggleOpen"|"toggleLock"|"toggleCollision"|"toggleEnabled"|"delete"|"door"|"window"|"wall"|"toggleSight"|"toggleSide"|"reverseSide"|"toggleDoor"|"toggleWindow"|SightDirection;
export function applyArchitectureCommand(scene:ArchitectureScene,expected:WallPath,command:ArchitectureCommand){
 if(command==="toggleSight")command=obstacleSight(expected)==="none"?"both":"none";
 if(command==="toggleSide")command=obstacleSight(expected)==="both"?"forward":"both";
 if(command==="reverseSide"){const sight=obstacleSight(expected);if(sight!=="forward"&&sight!=="reverse")return null;command=sight==="forward"?"reverse":"forward";}
 if(command==="toggleDoor"||command==="toggleWindow"){const kind=command==="toggleDoor"?"door":"window";if(expected.kind!==kind&&expected.kind!=="wall")return null;command=expected.kind===kind?"wall":kind;}
 if(command==="toggleOpen")return toggleObstacleDoor(scene,expected);
 if(command==="toggleLock")return toggleObstacleLock(scene,expected);
 if(command==="delete")return replaceObstacle(scene,expected,[]);
 if(command==="toggleCollision")return replaceObstacle(scene,expected,[{...expected,collision:!expected.collision}]);
 if(command==="toggleEnabled")return replaceObstacle(scene,expected,[{...expected,enabled:!expected.enabled}]);
 if(command==="door"||command==="window"||command==="wall"){
  if(expected.kind===command||command!=="wall"&&(expected.closed||expected.points.length!==2))return null;
  const {sight:_,playerRequest:__,...rest}=expected;
  const next=parseWallPath({...rest,kind:command,collision:command==="window"?true:expected.collision,oneSided:false,open:false,locked:false,sight:command==="window"?"none":"both"});
  return next?replaceObstacle(scene,expected,[next]):null;
 }
 return replaceObstacle(scene,expected,[{...expected,sight:command,oneSided:command==="forward"||command==="reverse"}]);
}
export function selectedArchitecturePath(scene:ArchitectureScene,item:{type:string;visible?:boolean;metadata:Record<string,unknown>}){
 if(!architectureSelectionOwned(item)||item.type!=="CURVE"||item.metadata[ARCHITECTURE_SELECT_PART]!=="line"||item.visible!==false)return null;
 const path=scene.paths.find(p=>p.id===item.metadata[ARCHITECTURE_SELECT_PATH]);
 return path&&JSON.stringify(path)===item.metadata[ARCHITECTURE_SELECT_SIGNATURE]?path:null;
}
export function selectionPlanKey(p:ArchitectureSelectionPlan){return p.path.id+"/"+p.part;}
export function selectionItemKey(i:{metadata:Record<string,unknown>}){return String(i.metadata[ARCHITECTURE_SELECT_PATH])+"/"+String(i.metadata[ARCHITECTURE_SELECT_PART]);}
export function selectionElevation(p:ArchitectureSelectionPlan){return elevationOf(p.path);}
