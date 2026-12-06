import OBR from "@owlbear-rodeo/sdk";
import {readPreferences} from "../../core/storage/preferences";
import {subscribeToValidatedRolls,openValidatedRollModal,notifyInfo} from "./vendor/owlbear";
import {translate} from "../../i18n/translate";
let started=false;
export function setupLootBackground(){
 if(started||!OBR.isAvailable)return;
 started=true;
 OBR.onReady(()=>{
   subscribeToValidatedRolls(summary=>{
     const preferences=readPreferences();
     if(!preferences.moduleStates["loot-table"])return;
     const roomId=OBR.room.id;
     void openValidatedRollModal(summary,roomId).then(()=>notifyInfo(translate(preferences.language,"lootAddon.integration.sharedNotification",{name:summary.validatedBy||"",table:summary.tableName}))).catch(error=>console.warn("[Loot received gain]",error));
   });
 });
}
