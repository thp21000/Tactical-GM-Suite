import {subscribePlayerChange,subscribeSceneReady} from "../../../core/obr/sdkEvents";
import OBR from "@owlbear-rodeo/sdk";
import {ROOM_METADATA_KEYS} from "../../../core/constants/ids";
import {readRoomMetadata} from "../../../core/obr/roomGateway";
import {isCombatActive,normalizeEncounter} from "../../initiative/services/initiativeEncounter";
import type {InitiativeEncounterState} from "../../initiative/initiativeTypes";
import {subscribeToInitiativeState} from "../../initiative/services/initiativeStorage";
import {readEmbeddedStatToken,STAT_TOKEN_LINK_METADATA_KEY} from "./statTokenSceneLinks";
import {isSupportedStatTokenItem} from "./statTokenEligibility";
import {reconcileTokenConditionsForEncounter} from "./statConditionDurationModel";
const BATCH_SIZE=40;
async function syncEncounterConditions(encounter:InitiativeEncounterState,valid:()=>boolean){
 if(!valid()||await OBR.player.getRole()!=="GM"||!await OBR.scene.isReady())return;
 const members=new Set(encounter.participants.flatMap(p=>p.sourceItemId?[p.sourceItemId]:[]));
 const items=await OBR.scene.items.getItems();
 const ids=items.filter(item=>{
  if(!isSupportedStatTokenItem(item))return false;
  const token=readEmbeddedStatToken(item);
  return !!token?.conditions.length&&!!reconcileTokenConditionsForEncounter(token,encounter,members.has(item.id));
 }).map(item=>item.id);
 for(let i=0;i<ids.length;i+=BATCH_SIZE){
  if(!valid()||await OBR.player.getRole()!=="GM"||!await OBR.scene.isReady()||!valid())return;
  await OBR.scene.items.updateItems(ids.slice(i,i+BATCH_SIZE),drafts=>{
   if(!valid())return;
   for(const item of drafts){
    const token=readEmbeddedStatToken(item);if(!token||!isSupportedStatTokenItem(item))continue;
    const updated=reconcileTokenConditionsForEncounter(token,encounter,members.has(item.id));
    if(!updated)continue;
    const raw=item.metadata[STAT_TOKEN_LINK_METADATA_KEY] as {profile?:Record<string,unknown>};
    if(!raw?.profile)continue;
    // Patch conditions only. Do not serialize or replace HP, notes or private
    // references from an earlier read of the token.
    raw.profile.conditions=JSON.parse(JSON.stringify(updated.conditions));
    raw.profile.updatedAt=new Date(Math.max(Date.now(),Date.parse(token.updatedAt)+1||0)).toISOString();
   }
  });
 }
}
export function setupStatConditionInitiativeSync():()=>void{
 let disposed=false,sceneEpoch=0,queue=Promise.resolve(),previousSignature:string|undefined,revision=0;
 const roomId=OBR.room.id;
 const enqueue=(encounter:InitiativeEncounterState)=>{
  const signature=JSON.stringify([encounter.id,encounter.round,isCombatActive(encounter),encounter.participants.map(p=>p.sourceItemId).sort()]);
  if(signature===previousSignature)return;
  previousSignature=signature;
  const epoch=sceneEpoch,run=++revision;
  queue=queue.then(()=>syncEncounterConditions(encounter,()=>!disposed&&sceneEpoch===epoch&&OBR.room.id===roomId))
   .catch(error=>{if(run===revision)previousSignature=undefined;console.warn("[Stats condition durations]",error);});
 };
 const refresh=async()=>{
  const epoch=sceneEpoch,run=revision;
  try{
   const metadata=await readRoomMetadata();
   if(disposed||sceneEpoch!==epoch||revision!==run||OBR.room.id!==roomId)return;
   const state=metadata[ROOM_METADATA_KEYS.INITIATIVE_STATE];
   if(state!=null)enqueue(normalizeEncounter(state));
  }catch(error){console.warn("[Stats condition duration initialization]",error);}
 };
 const off=subscribeToInitiativeState(enqueue);
 const offScene=subscribeSceneReady(()=>{sceneEpoch++;previousSignature=undefined;});
 let lastRole:string|undefined;
 const offRole=subscribePlayerChange(player=>{const before=lastRole;lastRole=player.role;if(before!==undefined&&before!==player.role){sceneEpoch++;previousSignature=undefined;}else if(before===undefined&&player.role!=="GM"){sceneEpoch++;previousSignature=undefined;}});
 void OBR.player.getRole().then(role=>{if(lastRole===undefined)lastRole=role;}).catch(()=>undefined);
 void refresh();
 return ()=>{disposed=true;sceneEpoch++;off();offScene();offRole();};
}
