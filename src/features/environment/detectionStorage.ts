import OBR from "@owlbear-rodeo/sdk";
import {readLocalDocument,modifyLocalDocument} from "../../core/storage/localDatabase";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {readGameSystem} from "../../core/preferences/roomGameSystem";
import {parseDetectionDocument,writeDetection,activeDetectionRecords,type DetectionDocument,type DetectionState} from "./creatureDetectionModel";
import type {VisionSystem} from "./environmentModel";
export const DETECTION_SIGNAL="fr.quentin.tactical-gm-suite/environment/detectionChanged";
type Scope={room:string;gm:string;system:VisionSystem};
const key=(scope:Scope)=>"tgm-detection/v1/"+JSON.stringify([scope.room,scope.gm,scope.system]);
async function requireScope(scope:Scope,current:()=>boolean){
 if(!current()||!OBR.isAvailable||!OBR.isReady||OBR.room.id!==scope.room||!await OBR.scene.isReady()||await OBR.player.getRole()!=="GM"||await OBR.player.getId()!==scope.gm||await readGameSystem()!==scope.system||!current())throw Error("detectionScope");
}
export async function detectionScope(system:VisionSystem,current:()=>boolean):Promise<Scope>{
 const scope={room:OBR.room.id,gm:await OBR.player.getId(),system};await requireScope(scope,current);return scope;
}
export async function loadDetection(scope:Scope,current:()=>boolean){
 await requireScope(scope,current);
 const doc=parseDetectionDocument(await readLocalDocument<unknown>(key(scope)));
 await requireScope(scope,current);if(!doc)throw Error("detectionInvalid");return doc.records;
}
export async function saveDetection(scope:Scope,observerId:string,targetId:string,state:DetectionState|undefined,current:()=>boolean){
 await requireScope(scope,current);
 const items=await OBR.scene.items.getItems([observerId,targetId]);
 if(items.filter(isSupportedTacticalTokenItem).length!==2||!items.some(i=>i.id===observerId)||!items.some(i=>i.id===targetId))throw Error("detectionMissing");
 await requireScope(scope,current);
 const doc=await modifyLocalDocument<DetectionDocument>(key(scope),raw=>{
  if(!current())throw Error("detectionScope");
  const old=parseDetectionDocument(raw);if(!old)throw Error("detectionInvalid");
  return {v:1,records:writeDetection(old.records,observerId,targetId,state)};
 });
 await requireScope(scope,current);
 try{localStorage.setItem(DETECTION_SIGNAL,crypto.randomUUID());}catch{/* local notification only */}
 return doc.records;
}
export async function clearSceneDetection(scope:Scope,current:()=>boolean){
 await requireScope(scope,current);
 const ids=new Set((await OBR.scene.items.getItems()).filter(isSupportedTacticalTokenItem).map(i=>i.id));
 await requireScope(scope,current);
 const doc=await modifyLocalDocument<DetectionDocument>(key(scope),raw=>{
  if(!current())throw Error("detectionScope");
  const old=parseDetectionDocument(raw);if(!old)throw Error("detectionInvalid");
  const active=new Set(activeDetectionRecords(old.records,ids));
  return {v:1,records:old.records.filter(r=>!active.has(r))};
 });
 await requireScope(scope,current);
 try{localStorage.setItem(DETECTION_SIGNAL,crypto.randomUUID());}catch{/* local notification only */}
 return doc.records;
}
