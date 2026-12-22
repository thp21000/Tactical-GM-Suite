import type {ArchitectureScene} from "./architectureModel.ts";
import type {NativePlayerState} from "./nativePlayerVisionModel.ts";
export type VisionRosterFilter="all"|"enabled"|"disabled";
export function filterVisionRoster<T extends {name:string;profile:{enabled?:boolean}}>(tokens:readonly T[],query:string,filter:VisionRosterFilter):T[]{
 const normalize=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
 const term=normalize(query);
 return tokens.filter(t=>(!term||normalize(t.name).includes(term))&&(filter==="all"||(filter==="enabled"?t.profile.enabled!==false:t.profile.enabled===false)));
}
export function visionSceneAction(scene:ArchitectureScene|null,filled:boolean|null,state:NativePlayerState|undefined):"resume"|"repair"|"none"{
 if(!scene)return "none";
 if(scene.autoVision===false)return "resume";
 if(state==="error"||state==="provider"||state==="walls"||state==="fog")return "repair";
 // Automatic startup does not need a manual action in normal operation.
 return scene.playerVision&&filled===false?"repair":"none";
}
