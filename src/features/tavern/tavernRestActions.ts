import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {subscribeSceneReady} from "../../core/obr/sdkEvents";
import {createOperationScope} from "../../core/obr/operationScope";
import {readGameSystem} from "../../core/preferences/roomGameSystem";
import {readInitiativeState} from "../initiative/services/initiativeStorage";
import {isCombatActive} from "../initiative/services/initiativeEncounter";
import {readEmbeddedStatToken} from "../stats/services/statTokenSceneLinks";
import {isSupportedStatTokenItem} from "../stats/services/statTokenEligibility";
import {findRoleTracker} from "../stats/services/statTrackerRoles";
import {updateEmbeddedStatToken} from "../stats/services/statEmbeddedProfileActions";
import {setTrackerValue} from "../stats/services/statTrackers";
import type {StatTrackedToken} from "../stats/statTypes";
import type {GameSystemPreference} from "../../core/config/appOptions";
import {restRecovery,type RestInput} from "./tavernRestModel";
export type RestTarget={itemId:string;tokenId:string;trackerId:string;name:string;current:number;max:number};
function target(token:StatTrackedToken|undefined):RestTarget|undefined{
 if(!token||!token.sourceItemId||token.isTracked===false||token.tokenType!=="pc")return;
 const hp=findRoleTracker(token.trackers,"hp");
 if(!hp||typeof hp.current!=="number"||typeof hp.max!=="number"||!Number.isFinite(hp.current)||!Number.isFinite(hp.max)||hp.current<0||hp.max<=0||hp.current>hp.max)return;
 return {itemId:token.sourceItemId,tokenId:token.id,trackerId:hp.id,name:token.name,current:hp.current,max:hp.max};
}
export function restTargets(items:Item[]):RestTarget[]{
 return items.filter(isSupportedStatTokenItem).flatMap(item=>{const t=target(readEmbeddedStatToken(item));return t?[t]:[];}).sort((a,b)=>a.name.localeCompare(b.name));
}
export async function applyTavernRest(roomId:string,expected:RestTarget,system:GameSystemPreference,input:RestInput,stillCurrent:()=>boolean){
 if(!OBR.isAvailable||!OBR.isReady||OBR.room.id!==roomId||!stillCurrent())throw Error("scope");
 const scope=createOperationScope(()=>OBR.room.id),off=subscribeSceneReady(()=>scope.invalidate());
 const check=()=>{scope.assertCurrent();if(!stillCurrent())throw Error("scope");};
 try{
  if(await OBR.player.getRole()!=="GM"||!await OBR.scene.isReady())throw Error("scope");
  check();
  if(await readGameSystem()!==system)throw Error("scope");
  if(isCombatActive(await readInitiativeState()))throw Error("restCombat");
  if(await OBR.player.getRole()!=="GM")throw Error("scope");
  check();
  const amount=restRecovery(system,expected.current,expected.max,input);
  if(amount===undefined||amount<=0)throw Error("scope");
  let applied=false;
  const result=await updateEmbeddedStatToken(expected.itemId,token=>{
   check();
   const fresh=target(token);
   if(!fresh||fresh.tokenId!==expected.tokenId||fresh.trackerId!==expected.trackerId||fresh.current!==expected.current||fresh.max!==expected.max)throw Error("scope");
   applied=true;
   return {...token,trackers:token.trackers.map(t=>t.id===fresh.trackerId?setTrackerValue(t,fresh.current+amount):t)};
  });
  check();if(!result||!applied)throw Error("scope");
  return amount;
 }finally{off();scope.close();}
}
