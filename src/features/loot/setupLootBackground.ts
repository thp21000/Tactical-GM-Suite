import OBR from "@owlbear-rodeo/sdk";
import {MODULE_IDS} from "../../core/constants/ids";
import {watchLocalModule} from "../../core/modules/localModuleBackground";
import {readPreferences} from "../../core/storage/preferences";
import {subscribeToValidatedRolls,openValidatedRollModal,notifyInfo} from "./vendor/owlbear";
import {createLootReceiveGuard} from "./lootBroadcastPolicy";
import {translate} from "../../i18n/translate";
let started=false;
export function setupLootBackground(){
 if(started||!OBR.isAvailable)return;
 started=true;
 OBR.onReady(()=>{
   // Preserve the anti-replay history across local disable/enable cycles.
   let roomId=OBR.room.id,guard=createLootReceiveGuard();
   let queue=Promise.resolve();
   watchLocalModule(MODULE_IDS.LOOT_TABLE,()=>{
     let active=true;
     if(roomId!==OBR.room.id){roomId=OBR.room.id;guard=createLootReceiveGuard();}
     const scope=roomId;
     const valid=()=>active&&OBR.room.id===scope&&readPreferences().moduleStates[MODULE_IDS.LOOT_TABLE]===true;
     const off=subscribeToValidatedRolls(summary=>{
       if(!valid())return;
       queue=queue.then(async()=>{
         if(!valid())return;
         await openValidatedRollModal(summary,scope,valid);
         if(valid())await notifyInfo(translate(readPreferences().language,"lootAddon.integration.sharedNotification",{name:summary.validatedBy||"",table:summary.tableName}));
       }).catch(error=>{if(valid())console.warn("[Loot received gain]",error);});
     },guard);
     return ()=>{active=false;off();};
   });
 });
}
