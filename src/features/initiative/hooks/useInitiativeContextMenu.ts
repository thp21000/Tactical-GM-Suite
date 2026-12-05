import OBR from "@owlbear-rodeo/sdk";
import {INITIATIVE_CONTEXT_MENU_ID} from "../initiativeConstants";
import {mutateInitiativeState,readInitiativeState} from "../services/initiativeStorage";
import {isZeroHitPoints} from "../services/initiativeHealth";
import {normalizeParticipantType} from "../services/initiativeEncounter";
import {isSupportedTacticalTokenItem} from "../../../core/tokens/tokenEligibility";
import {readEmbeddedStatToken} from "../../stats/services/statTokenSceneLinks";
// Retire standalone context action. Reconcile linked HP in the permanent
// background, even while the Initiative page is closed.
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
       const s=await readInitiativeState();
       if(!s.participants.length)return;
       const ids=s.participants.flatMap(p=>p.sourceItemId?[p.sourceItemId]:[]);
       const items=await OBR.scene.items.getItems(ids);
       const profiles=new Map(items.filter(isSupportedTacticalTokenItem).map(item=>[item.id,readEmbeddedStatToken(item)]));
       if(s.participants.some(p=>{
         if(!p.sourceItemId||!profiles.has(p.sourceItemId))return false;
         const token=profiles.get(p.sourceItemId);
         return isZeroHitPoints(token?.trackers??[])!==p.isDefeated||normalizeParticipantType(token?.tokenType)!==p.type;
       }))await mutateInitiativeState(s=>s);
     }catch(error){console.warn("[Initiative health]",error);}
     finally{running=false;if(dirty){dirty=false;schedule();}}
   };
   const schedule=()=>{if(timer!==undefined)clearTimeout(timer);timer=setTimeout(()=>void flush(),100);};
   OBR.scene.items.onChange(items=>{
     const next=JSON.stringify(items.filter(isSupportedTacticalTokenItem).map(item=>{const token=readEmbeddedStatToken(item);return [item.id,isZeroHitPoints(token?.trackers??[]),normalizeParticipantType(token?.tokenType)];}).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
     if(next!==signature){signature=next;schedule();}
   });
   OBR.scene.onReadyChange(ready=>{if(ready){signature="";schedule();}});
   schedule();
 });
}
