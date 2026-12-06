import {subscribeSceneReady,subscribeSceneItems,subscribePlayerChange} from "../../../core/obr/sdkEvents";
import {subscribeGameSystem} from "../../../core/preferences/roomGameSystem";
import OBR from "@owlbear-rodeo/sdk";
import {INITIATIVE_CONTEXT_MENU_ID} from "../initiativeConstants";
import {mutateInitiativeState} from "../services/initiativeStorage";
import {isZeroHitPoints} from "../services/initiativeHealth";
import {normalizeParticipantType} from "../services/initiativeEncounter";
import {isSupportedTacticalTokenItem} from "../../../core/tokens/tokenEligibility";
import {readEmbeddedStatToken,isStatTokenTrackedItem} from "../../stats/services/statTokenSceneLinks";
import {INITIATIVE_VISIBILITY_KEY} from "../services/initiativeTokenProfile";
export function setupInitiativeContextMenu():void{
 OBR.onReady(()=>{
   void OBR.contextMenu.remove(INITIATIVE_CONTEXT_MENU_ID).catch(()=>undefined);
   let timer:ReturnType<typeof setTimeout>|undefined;
   let running=false,dirty=false,signature="";
   const flush=async()=>{
     timer=undefined;if(running){dirty=true;return;}
     running=true;
     try{
       if(await OBR.player.getRole()!=="GM"||!await OBR.scene.isReady())return;
       await mutateInitiativeState(s=>s);
     }catch(error){console.warn("[Initiative sync]",error);}
     finally{running=false;if(dirty){dirty=false;schedule();}}
   };
   const schedule=()=>{if(timer!==undefined)clearTimeout(timer);timer=setTimeout(()=>void flush(),100);};
   subscribeSceneItems(items=>{
     const next=JSON.stringify(items.filter(isSupportedTacticalTokenItem).map(item=>{const token=readEmbeddedStatToken(item);return [item.id,isStatTokenTrackedItem(item),isZeroHitPoints(token?.trackers??[]),normalizeParticipantType(token?.tokenType),item.visible,item.metadata[INITIATIVE_VISIBILITY_KEY]];}).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
     if(next!==signature){signature=next;schedule();}
   });
   subscribeGameSystem(()=>schedule());
   subscribeSceneReady(ready=>{if(ready){signature="";schedule();}});
   let lastRole:string|undefined;
   subscribePlayerChange(player=>{if(player.role===lastRole)return;lastRole=player.role;if(player.role==="GM")schedule();});
   void OBR.player.getRole().then(role=>{if(lastRole===undefined)lastRole=role;}).catch(()=>undefined);
   schedule();
 });
}
