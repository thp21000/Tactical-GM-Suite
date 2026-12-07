import OBR from "@owlbear-rodeo/sdk";
import {subscribeSceneReady} from "../../core/obr/sdkEvents";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {readGameSystem} from "../../core/preferences/roomGameSystem";
import {readStatTrackerState} from "../stats/services/statStorage";
import {createTrackersFromPreset,presetsForSystem} from "../stats/services/statPresets";
import {createTracker} from "../stats/services/statTrackers";
import {createTrackedToken} from "../stats/services/statTokens";
import {readEmbeddedStatToken,STAT_TOKEN_LINK_METADATA_KEY} from "../stats/services/statTokenSceneLinks";
import {createEmbeddedStatTokenMetadata,isConditionOnlyStatHost,STAT_CONDITION_ONLY_HOST_METADATA_KEY} from "../stats/services/statEmbeddedProfileActions";
import {readTokenPlayerAssignment} from "../../core/tokens/tokenPlayerAssignment";
import {readInitiativeState,mutateInitiativeState} from "../initiative/services/initiativeStorage";
import {addParticipants,isCombatActive,sortEncounter} from "../initiative/services/initiativeEncounter";
import {initiativeInputForItem} from "../initiative/services/initiativeSceneState";
import {BOSS_KEY,defaultBossProfile,normalizeBossProfile,readBossProfile,type BossProfile} from "./bossModel";
async function withScene<T>(work:(guard:()=>void)=>Promise<T>):Promise<T>{
 const room=OBR.room.id;let changed=false;const off=subscribeSceneReady(()=>{changed=true;});
 const guard=()=>{if(changed||OBR.room.id!==room)throw Error("bossSceneChanged");};
 try{if(await OBR.player.getRole()!=="GM"||!await OBR.scene.isReady())throw Error("bossPermission");guard();return await work(guard);}finally{off();}
}
export async function enrollBoss(itemId:string){
 return withScene(async guard=>{
  const encounter=await readInitiativeState();guard();
  if(isCombatActive(encounter))throw Error("bossCombatActive");
  const [settings,system]=await Promise.all([readStatTrackerState(),readGameSystem()]);guard();
  const trackers=createTrackersFromPreset("enemy",presetsForSystem(settings,system)).map(createTracker);
  await OBR.scene.items.updateItems([itemId],drafts=>{
   guard();const item=drafts[0];if(!item||!isSupportedTacticalTokenItem(item))throw Error("bossMissing");
   const old=readEmbeddedStatToken(item),assignment=readTokenPlayerAssignment(item);
   const token=old??createTrackedToken({sourceItemId:item.id,name:item.name||"Boss",tokenType:"enemy",assignedPlayerId:assignment?.playerId,assignedPlayerName:assignment?.playerName});
   const next={...token,tokenType:"enemy" as const,isTracked:true,trackers:!old||isConditionOnlyStatHost(item)?trackers:old.trackers,updatedAt:new Date(Math.max(Date.now(),Date.parse(token.updatedAt)+1||0)).toISOString()};
   item.metadata[STAT_TOKEN_LINK_METADATA_KEY]=JSON.parse(JSON.stringify(createEmbeddedStatTokenMetadata(next,true)));
   delete item.metadata[STAT_CONDITION_ONLY_HOST_METADATA_KEY];
   item.metadata[BOSS_KEY]=readBossProfile(item.metadata)??defaultBossProfile(token.name);
   item.visible=false;
  });
  guard();
  const [prepared]=await OBR.scene.items.getItems([itemId]);
  guard();if(!prepared||!readBossProfile(prepared.metadata))throw Error("bossMissing");
  const input={...initiativeInputForItem(prepared),type:"enemy" as const,isActive:false,isHiddenFromPlayers:true};
  return mutateInitiativeState(state=>{
   guard();if(isCombatActive(state))throw Error("bossCombatActive");
   if(!state.participants.some(p=>p.sourceItemId===itemId))return addParticipants(state,[input]);
   return sortEncounter({...state,participants:state.participants.map(p=>p.sourceItemId===itemId?{...p,type:"enemy",isActive:false,isHiddenFromPlayers:true,updatedAt:new Date().toISOString()}:p),updatedAt:new Date().toISOString()});
  });
 });
}
export async function saveBossProfile(itemId:string,value:BossProfile){
 const profile=normalizeBossProfile(value);if(!profile)throw Error("bossInvalid");
 return withScene(async guard=>{
  await OBR.scene.items.updateItems([itemId],drafts=>{
   guard();const item=drafts[0];if(!item||!isSupportedTacticalTokenItem(item)||!readBossProfile(item.metadata))throw Error("bossMissing");
   item.metadata[BOSS_KEY]=profile;
  });guard();
 });
}
export async function removeBossMode(itemId:string){
 return withScene(async guard=>{
  await OBR.scene.items.updateItems([itemId],drafts=>{
   guard();const item=drafts[0];if(!item||!isSupportedTacticalTokenItem(item))throw Error("bossMissing");
   delete item.metadata[BOSS_KEY];
  });guard();
 });
}
