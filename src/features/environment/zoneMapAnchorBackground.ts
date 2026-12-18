import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribeSceneItems,subscribeSceneMetadata,subscribeSceneReady,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {ZONE_SCENE_KEY,parseZones} from "./zoneModel";
import {mapPose,planAnchorSync,anchorPoseSignature,type MapPose} from "./zoneMapAlignmentModel";
import {isPaused,PAUSE_KEY} from "./environmentSafetyModel";
import {writeZones} from "./zoneSceneService";
const DELAY=500;
let initialized=false;
export function setupZoneMapAnchorBackground(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  let epoch=0,revision=0,role:string|undefined,owner:string|undefined,room=OBR.room.id,ids=new Set<string>(),seen="",poseSeen="",timer:ReturnType<typeof setTimeout>|undefined,queue=Promise.resolve();
  const enabled=()=>readPreferences().moduleStates[MODULE_IDS.ENVIRONMENT]===true;
  const posesOf=(items:Item[])=>items.flatMap(i=>{const p=ids.has(i.id)?mapPose(i):null;return p?[p]:[];});
  const invalidate=()=>{revision++;if(timer!==undefined)clearTimeout(timer);timer=undefined;};
  const schedule=()=>{
   invalidate();if(!enabled()||role!=="GM"||!owner||!ids.size)return;
   const ticket=revision,scene=epoch,scope=room,self=owner;
   timer=setTimeout(()=>{timer=undefined;
    queue=queue.catch(()=>undefined).then(async()=>{
     const current=()=>ticket===revision&&scene===epoch&&scope===OBR.room.id&&owner===self&&role==="GM"&&enabled();
     if(!current()||!await OBR.scene.isReady()||!current())return;
     const [meta,actualRole,actualOwner]=await Promise.all([OBR.scene.getMetadata(),OBR.player.getRole(),OBR.player.getId()]);
     if(!current()||actualRole!=="GM"||actualOwner!==self||isPaused(meta))return;
     const expected=parseZones(meta[ZONE_SCENE_KEY]),targets=new Set(expected.zones.flatMap(z=>z.mapAnchor?.auto&&z.mapAnchor.owner===self?[z.mapAnchor.pose.id]:[]));
     if(!targets.size)return;
     const items=await OBR.scene.items.getItems([...targets]);if(!current())return;
     const poses=new Map<string,MapPose>();
     for(const item of items){const p=mapPose(item);if(p)poses.set(p.id,p);}
     const next=planAnchorSync(expected,self,poses);
     if(JSON.stringify(next)===JSON.stringify(expected))return;
     await writeZones(current,old=>JSON.stringify(old)===JSON.stringify(expected)?next:null,meta=>!isPaused(meta));
    }).catch(error=>console.warn("[TGM map anchor]",error));
   },DELAY);
  };
  const reset=()=>{epoch++;invalidate();room=OBR.room.id;ids=new Set();seen="";poseSeen="";};
  const read=async()=>{
   const scene=epoch,scope=room;
   try{
    if(!await OBR.scene.isReady()||scene!==epoch||scope!==OBR.room.id)return;
    const [meta,r,self]=await Promise.all([OBR.scene.getMetadata(),OBR.player.getRole(),OBR.player.getId()]);
    if(scene!==epoch||scope!==OBR.room.id)return;
    role=r;owner=self;update(meta);
   }catch(error){console.warn("[TGM map anchor read]",error);}
  };
  const update=(meta:Record<string,unknown>)=>{
   if(room!==OBR.room.id)reset();
   const sig=JSON.stringify([meta[ZONE_SCENE_KEY]??null,meta[PAUSE_KEY]??null,role,owner]);
   if(sig===seen)return;seen=sig;
   const next=new Set(parseZones(meta[ZONE_SCENE_KEY]).zones.flatMap(z=>role==="GM"&&z.mapAnchor?.auto&&z.mapAnchor.owner===owner?[z.mapAnchor.pose.id]:[]));
   if(JSON.stringify([...next].sort())!==JSON.stringify([...ids].sort()))poseSeen="";
   ids=next;
   if(isPaused(meta)){invalidate();return;}
   schedule();
  };
  subscribeSceneReady(()=>{reset();void read();});
  subscribeSceneMetadata(update);
  subscribeSceneItems(items=>{
   if(room!==OBR.room.id){reset();void read();return;}
   if(!ids.size||role!=="GM"||!enabled())return;
   const sig=anchorPoseSignature(ids,posesOf(items));
   if(sig!==poseSeen){poseSeen=sig;schedule();}
  });
  subscribePlayerChange(p=>{if(role!==p.role){role=p.role;reset();void read();}});
  window.addEventListener("storage",e=>{if(e.key===null||e.key===STORAGE_KEYS.PREFERENCES){invalidate();if(enabled())void read().then(schedule);}});
  void read();
 });
}
