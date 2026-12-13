import OBR from "@owlbear-rodeo/sdk";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {createTrackedToken} from "../stats/services/statTokens";
import {createEmbeddedStatTokenMetadata,STAT_CONDITION_ONLY_HOST_METADATA_KEY} from "../stats/services/statEmbeddedProfileActions";
import {readEmbeddedStatToken,readStatTokenLinkMetadata,STAT_TOKEN_LINK_METADATA_KEY} from "../stats/services/statTokenSceneLinks";
import {createOrUpdateTokenOverlay} from "../stats/services/statTokenOverlayObrSync";
import type {StatTrackedToken} from "../stats/statTypes";

// Same embedded flag as Stats: no room data or second overlay.
export async function setTacticalTokenName(itemId:string,show:boolean){
 const room=OBR.room.id;let changed=false;
 const offScene=OBR.scene.onReadyChange(()=>{changed=true;});
 const offRole=OBR.player.onChange(p=>{if(p.role!=="GM")changed=true;});
 const valid=()=>!changed&&OBR.room.id===room;
 try{
  if(await OBR.player.getRole()!=="GM"||!await OBR.scene.isReady()||!valid())throw Error("scope");
  let updated:StatTrackedToken|undefined;
  await OBR.scene.items.updateItems([itemId],drafts=>{
   const item=drafts[0];if(!valid()||!item||!isSupportedTacticalTokenItem(item))throw Error("scope");
   const existing=readEmbeddedStatToken(item);
   if(!existing&&!show)return;
   if(existing&&existing.showNameOnToken===show){updated=existing;return;}
   const host=existing??{...createTrackedToken({sourceItemId:item.id,name:item.name||"Token",tokenType:"other"}),isTracked:false};
   updated={...host,showNameOnToken:show,updatedAt:new Date(Math.max(Date.now(),Date.parse(host.updatedAt)+1||0)).toISOString()};
   if(existing){
    // Patch the raw profile only; leave all trackers, notes and extensions intact.
    const raw=item.metadata[STAT_TOKEN_LINK_METADATA_KEY] as Record<string,unknown>;
    item.metadata[STAT_TOKEN_LINK_METADATA_KEY]={...raw,profile:{...(raw.profile as Record<string,unknown>),showNameOnToken:show,updatedAt:updated.updatedAt}};
   }else{
    const link=createEmbeddedStatTokenMetadata(updated,false);
    const previous=readStatTokenLinkMetadata(item);
    if(previous?.tokenId)link.tokenId=previous.tokenId;
    item.metadata[STAT_TOKEN_LINK_METADATA_KEY]=JSON.parse(JSON.stringify(link));
    item.metadata[STAT_CONDITION_ONLY_HOST_METADATA_KEY]=true;
   }
  });
  if(!valid())throw Error("scope");
  if(updated){const result=await createOrUpdateTokenOverlay(updated);if(result.status==="error")throw Error(result.message);}
 }finally{offScene();offRole();}
}
