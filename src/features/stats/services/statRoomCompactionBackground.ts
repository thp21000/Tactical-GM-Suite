import OBR,{type Item,type Metadata} from "@owlbear-rodeo/sdk";
import {ROOM_METADATA_KEYS} from "../../../core/constants/ids";
import {readRoomMetadata,updateRoomMetadata} from "../../../core/obr/roomGateway";
import {subscribeRoomMetadata,subscribeSceneItems,subscribeSceneReady,subscribePlayerChange} from "../../../core/obr/sdkEvents";
import {STAT_ROOM_SETTINGS_METADATA_KEY} from "./statRoomSettings";
import {STAT_TOKEN_LINK_METADATA_KEY} from "./statTokenSceneLinks";
import {isSupportedStatTokenItem} from "./statTokenEligibility";
import {compactRoomStatsState,compactStatRoomSettings,roomStatsSourceIds,type StatSceneProof} from "./statRoomCompaction";

const stateKey=ROOM_METADATA_KEYS.STAT_TRACKER_STATE;
const settingsKey=STAT_ROOM_SETTINGS_METADATA_KEY;
export function setupRoomStatsCompaction():()=>void{
 const roomId=OBR.room.id;
 let active=true,gm=false,epoch=0,proofRevision=0,running=false,pending=false;
 let timer:ReturnType<typeof setTimeout>|undefined,roomSignature:string|undefined,itemSignature:string|undefined;
 let watched=new Set<string>();
 const valid=(run:number)=>active&&gm&&run===epoch&&OBR.room.id===roomId;
 function schedule(){
  pending=true;
  if(!active||!gm||running||timer!==undefined)return;
  timer=setTimeout(()=>{timer=undefined;void flush();},350);
 }
 function inspectRoom(metadata:Metadata){
  if(!active||!gm||OBR.room.id!==roomId)return;
  const signature=JSON.stringify([metadata[stateKey],metadata[settingsKey]]);
  if(signature===roomSignature)return;
  roomSignature=signature;
  watched=new Set(roomStatsSourceIds(metadata[stateKey]));
  itemSignature=undefined;
  schedule();
 }
 function inspectItems(items:Item[]){
  if(!active||!gm||!watched.size)return;
  const signature=JSON.stringify(items.filter(i=>watched.has(i.id)).map(i=>[i.id,i.metadata[STAT_TOKEN_LINK_METADATA_KEY]]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
  if(signature===itemSignature)return;
  itemSignature=signature;proofRevision++;schedule();
 }
 async function flush(){
  if(!active||!gm||running||!pending)return;
  running=true;pending=false;const run=epoch;
  try{
   if(await OBR.player.getRole()!=="GM"||!valid(run))return;
   const snapshot=await readRoomMetadata();
   if(!valid(run))return;
   const raw=snapshot[stateKey],settings=snapshot[settingsKey];
   const ids=roomStatsSourceIds(raw);watched=new Set(ids);
   let proofs:StatSceneProof[]=[];
   const proofRun=proofRevision;
   if(ids.length&&await OBR.scene.isReady()&&valid(run)){
    const items=await OBR.scene.items.getItems(ids);
    if(!valid(run)||proofRun!==proofRevision||!await OBR.scene.isReady()||!valid(run)||proofRun!==proofRevision)return;
    proofs=items.filter(isSupportedStatTokenItem).map(item=>({itemId:item.id,link:item.metadata[STAT_TOKEN_LINK_METADATA_KEY]}));
   }
   if(!valid(run))return;
   const stateSignature=JSON.stringify(raw);
   const compacted=compactRoomStatsState(raw,proofs);
   const compactSettings=compactStatRoomSettings(settings);
   if(compacted===raw&&compactSettings===settings)return;
   await updateRoomMetadata(current=>{
    if(!valid(run))return {};
    const patch:Metadata={};
    // Proofs refer to the snapshot inspected above. A concurrent write
    // invalidates them; the metadata subscription will reschedule.
    if(compacted!==raw&&proofRun===proofRevision&&JSON.stringify(current[stateKey])===stateSignature)patch[stateKey]=compacted;
    const latestSettings=current[settingsKey],nextSettings=compactStatRoomSettings(latestSettings);
    if(nextSettings!==latestSettings)patch[settingsKey]=nextSettings;
    return patch;
   },()=>{if(!valid(run)||proofRun!==proofRevision)throw Error("Stats compaction scope changed");});
  }catch(error){console.warn("[Stats room compaction]",error);}
  finally{running=false;if(pending)schedule();}
 }
 function setRole(role:string){
  const next=role==="GM";if(next===gm)return;
  gm=next;epoch++;roomSignature=undefined;itemSignature=undefined;watched.clear();
  if(timer!==undefined)clearTimeout(timer);timer=undefined;pending=false;
  if(gm)schedule();
 }
 const offRoom=subscribeRoomMetadata(inspectRoom);
 const offItems=subscribeSceneItems(inspectItems);
 const offScene=subscribeSceneReady(()=>{epoch++;itemSignature=undefined;if(gm)schedule();});
 let observedRole=false;
 const offRole=subscribePlayerChange(player=>{observedRole=true;setRole(player.role);});
 void OBR.player.getRole().then(role=>{if(active&&!observedRole)setRole(role);}).catch(error=>console.warn("[Stats compaction role]",error));
 return ()=>{active=false;epoch++;if(timer!==undefined)clearTimeout(timer);offRoom();offItems();offScene();offRole();};
}
