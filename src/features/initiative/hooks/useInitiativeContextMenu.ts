import OBR from "@owlbear-rodeo/sdk";
import {getTacticalTokenContextKeyFilters,isSupportedTacticalTokenItem} from "../../../core/tokens/tokenEligibility";
import {readEmbeddedStatToken} from "../../stats/services/statTokenSceneLinks";
import {INITIATIVE_CONTEXT_MENU_ID} from "../initiativeConstants";
import {addParticipants} from "../services/initiativeEncounter";
import {mutateInitiativeState} from "../services/initiativeStorage";
import type {InitiativeParticipantType} from "../initiativeTypes";

// Registered once in the permanent background, never by the page.
export function setupInitiativeContextMenu():void{
 OBR.onReady(()=>{
   void OBR.contextMenu.create({
     id:INITIATIVE_CONTEXT_MENU_ID,
     icons:[{icon:import.meta.env.BASE_URL+"icon.svg",label:"Initiative +",filter:{min:1,roles:["GM"],every:getTacticalTokenContextKeyFilters()}}],
     onClick:async context=>{
       try{
         if(await OBR.player.getRole()!=="GM")return;
         const items=context.items.filter(isSupportedTacticalTokenItem);
         if(!items.length)return;
         const inputs=items.map(item=>{
           const token=readEmbeddedStatToken(item);
           const type:InitiativeParticipantType=token?.tokenType==="pc"?"pc":token?.tokenType==="npc"?"npc":token?.tokenType==="enemy"?"creature":token?.tokenType==="trap"?"hazard":"unknown";
           return {sourceItemId:item.id,name:token?.name||item.name||"Token",type,initiative:0,conditions:[]};
         });
         await mutateInitiativeState(s=>addParticipants(s,inputs,items.filter(item=>item.visible===false).map(item=>item.id)));
       }catch(error){console.warn("[Initiative context menu]",error);}
     }
   }).catch(error=>console.warn("[Initiative context menu]",error));
 });
}
