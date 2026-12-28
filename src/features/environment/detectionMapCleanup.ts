import OBR from "@owlbear-rodeo/sdk";
import {subscribeSceneReady,subscribeSceneItems,subscribeSceneMetadata,subscribePlayerChange,subscribeRoomMetadata,subscribeSceneGrid,subscribeSceneLocalItems} from "../../core/obr/sdkEvents";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {detectionMapOwned,detectionMapHeartbeatKey,detectionMapCleanupIds,DETECTION_MAP_HEARTBEAT_PREFIX} from "./detectionMarkerModel";
const moduleEnabled=()=>readPreferences().moduleStates[MODULE_IDS.VISION]===true;
const readHeartbeat=(room:string,connection:string):unknown=>{try{return JSON.parse(localStorage.getItem(detectionMapHeartbeatKey(room,connection))??"null");}catch{return null;}};
// Independent background sweeper: local objects are not persisted by the
// extension. Never touch shared items or any other extension's objects.
let initialized=false;
export function setupDetectionMapCleanup(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  let epoch=0,running=false,dirty=false,force=false,timer:ReturnType<typeof setTimeout>|undefined;
  const schedule=(all=false)=>{force=force||all;dirty=true;if(!running)void sweep();};
  const sweep=async()=>{
   if(running||!dirty)return;running=true;dirty=false;const all=force;force=false;
   const ticket=epoch,room=OBR.room.id,current=()=>ticket===epoch&&room===OBR.room.id;
   try{
    if(!await OBR.scene.isReady()||!current())return;
    const items=await OBR.scene.local.getItems(detectionMapOwned);
    if(!current())return;
    if(timer!==undefined)clearTimeout(timer);timer=undefined;
    if(!items.length)return;
    const [role,connection]=await Promise.all([OBR.player.getRole(),OBR.player.getConnectionId()]);
    if(!current())return;
    const remove=detectionMapCleanupIds(items,{room,connection,role,enabled:moduleEnabled(),force:all},readHeartbeat(room,connection));
    if(current()&&remove.length)await OBR.scene.local.deleteItems(remove);
    if(current()&&items.length>remove.length)timer=setTimeout(()=>schedule(),1000);
   }catch{if(current())timer=setTimeout(()=>schedule(),1000);}
   finally{running=false;if(dirty)void sweep();}
  };
  const invalidate=()=>{epoch++;schedule(true);};
  subscribeSceneReady(invalidate);
  subscribeSceneItems(invalidate);
  subscribeSceneMetadata(invalidate);
  subscribeRoomMetadata(invalidate);
  subscribeSceneGrid(invalidate);
  let player="",party="";
  subscribePlayerChange(p=>{const next=JSON.stringify([p.id,p.connectionId,p.role]);if(player&&player!==next)invalidate();player=next;});
  OBR.party.onChange(players=>{const next=JSON.stringify(players.map(p=>[p.id,p.connectionId,p.role]).sort());if(party&&party!==next)invalidate();party=next;});
  subscribeSceneLocalItems(items=>{if(items.some(detectionMapOwned))schedule();});
  window.addEventListener("storage",e=>{if(e.key===null||e.key===STORAGE_KEYS.PREFERENCES||e.key.startsWith(DETECTION_MAP_HEARTBEAT_PREFIX)&&e.newValue===null)schedule();});
  schedule(true);
 });
}
