import OBR from "@owlbear-rodeo/sdk";
import {INITIATIVE_CONTEXT_MENU_ID} from "../initiativeConstants";
import {mutateInitiativeState,readInitiativeState} from "../services/initiativeStorage";
import {isZeroHitPoints} from "../services/initiativeHealth";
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
       const health=new Map(items.map(item=>[item.id,isZeroHitPoints(readEmbeddedStatToken(item)?.trackers??[])]));
       if(s.participants.some(p=>p.sourceItemId&&health.has(p.sourceItemId)&&health.get(p.sourceItemId)!==p.isDefeated))await mutateInitiativeState(s=>s);
     }catch(error){console.warn("[Initiative health]",error);}
     finally{running=false;if(dirty){dirty=false;schedule();}}
   };
   const schedule=()=>{if(timer!==undefined)clearTimeout(timer);timer=setTimeout(()=>void flush(),100);};
   OBR.scene.items.onChange(items=>{
     const next=JSON.stringify(items.flatMap(item=>{const token=readEmbeddedStatToken(item);return token?[[item.id,isZeroHitPoints(token.trackers)]]:[];}).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
     if(next!==signature){signature=next;schedule();}
   });
   OBR.scene.onReadyChange(ready=>{if(ready){signature="";schedule();}});
   schedule();
 });
}
