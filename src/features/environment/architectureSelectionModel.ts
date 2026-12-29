import {obstacleSight,parseWallPath,type ArchitectureScene,type WallPath,type SightDirection} from "./architectureModel.ts";
import {openingControls,replaceObstacle,toggleObstacleDoor,toggleObstacleLock} from "./architectureEditModel.ts";
import {elevationOf} from "./architectureElevationModel.ts";
export const ARCHITECTURE_SELECT="fr.quentin.tactical-gm-suite/environment/architectureSelection";
export const ARCHITECTURE_SELECT_PATH=ARCHITECTURE_SELECT+"/path";
export const ARCHITECTURE_SELECT_PART=ARCHITECTURE_SELECT+"/part";
export const ARCHITECTURE_SELECT_STATE=ARCHITECTURE_SELECT+"/state";
export const ARCHITECTURE_SELECT_KIND=ARCHITECTURE_SELECT+"/kind";
export const ARCHITECTURE_SELECT_SIGNATURE=ARCHITECTURE_SELECT+"/signature";
export const architectureSelectionOwned=(i:{type:string;metadata:Record<string,unknown>})=>(i.type==="CURVE"||i.type==="SHAPE")&&i.metadata[ARCHITECTURE_SELECT]===true;
export function openingState(p:WallPath){return !p.enabled?"disabled":p.open?"open":p.locked?"locked":"closed";}
export function architectureLineStyle(p:WallPath,editing:boolean){
 return {color:!p.enabled?"#85858a":p.open?"#65d6a5":p.kind==="door"?"#f3b35f":p.kind==="window"?"#78d8ef":"#000000",opacity:editing?.95:.52};
}
export function architectureSelectionPlans(scene:ArchitectureScene){
 return scene.paths.flatMap(path=>{
  const radius=12,center=openingControls(path,radius)[0];
  const signature=JSON.stringify(path);
  const meta=(part:"line"|"icon")=>({[ARCHITECTURE_SELECT]:true,[ARCHITECTURE_SELECT_PATH]:path.id,[ARCHITECTURE_SELECT_PART]:part,[ARCHITECTURE_SELECT_STATE]:openingState(path),[ARCHITECTURE_SELECT_KIND]:path.kind,[ARCHITECTURE_SELECT_SIGNATURE]:signature});
  const position=path.points[0],points=path.points.map(p=>({x:p.x-position.x,y:p.y-position.y}));
  return [{part:"line" as const,path,position,points,radius:0,metadata:meta("line")},...(center?[{part:"icon" as const,path,position:center.position,points:[],radius,metadata:meta("icon")}]:[])];
 });
}
export type ArchitectureSelectionPlan=ReturnType<typeof architectureSelectionPlans>[number];
export type ArchitectureCommand="toggleOpen"|"toggleLock"|"toggleCollision"|"toggleEnabled"|"delete"|"door"|"window"|"wall"|SightDirection;
export function applyArchitectureCommand(scene:ArchitectureScene,expected:WallPath,command:ArchitectureCommand){
 if(command==="toggleOpen")return toggleObstacleDoor(scene,expected);
 if(command==="toggleLock")return toggleObstacleLock(scene,expected);
 if(command==="delete")return replaceObstacle(scene,expected,[]);
 if(command==="toggleCollision")return replaceObstacle(scene,expected,[{...expected,collision:!expected.collision}]);
 if(command==="toggleEnabled")return replaceObstacle(scene,expected,[{...expected,enabled:!expected.enabled}]);
 if(command==="door"||command==="window"||command==="wall"){
  if(expected.kind===command||command!=="wall"&&(expected.closed||expected.points.length!==2))return null;
  const {sight:_,playerRequest:__,...rest}=expected;
  const next=parseWallPath({...rest,kind:command,oneSided:false,open:false,locked:false,sight:command==="window"?"none":"both"});
  return next?replaceObstacle(scene,expected,[next]):null;
 }
 return replaceObstacle(scene,expected,[{...expected,sight:command,oneSided:command==="forward"||command==="reverse"}]);
}
export function selectedArchitecturePath(scene:ArchitectureScene,item:{type:string;visible?:boolean;metadata:Record<string,unknown>}){
 if(!architectureSelectionOwned(item)||item.visible!==false)return null;
 const path=scene.paths.find(p=>p.id===item.metadata[ARCHITECTURE_SELECT_PATH]);
 return path&&JSON.stringify(path)===item.metadata[ARCHITECTURE_SELECT_SIGNATURE]?path:null;
}
export function selectionPlanKey(p:ArchitectureSelectionPlan){return p.path.id+"/"+p.part;}
export function selectionItemKey(i:{metadata:Record<string,unknown>}){return String(i.metadata[ARCHITECTURE_SELECT_PATH])+"/"+String(i.metadata[ARCHITECTURE_SELECT_PART]);}
export function selectionElevation(p:ArchitectureSelectionPlan){return elevationOf(p.path);}
