import OBR,{type Item,type Metadata} from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {readGameSystem,subscribeGameSystem} from "../../core/preferences/roomGameSystem";
import {subscribeSceneReady,subscribeSceneItems,subscribeSceneMetadata,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {ARCHITECTURE_KEY,parseArchitecture,type WallPoint} from "./architectureModel";
import {collisionSegments,reconcileCollisionMoves,sameCollisionPoint,type CollisionCorrection} from "./architectureCollisionModel";
import {readVision,visionProfileKey,parseVision} from "./visionProfileModel";
import {elevationOf} from "./architectureElevationModel";
import {nativeArchitectureGate} from "./nativeArchitectureModel";
import {nativeVisionProviderConflict} from "./nativePlayerVisionModel";
import {FOG_COMPAT_KEY,parseFogCompatibility} from "./fogCompatibilityModel";
import {providerItemFingerprint} from "./visionProviderModel";
import {isPaused} from "./environmentSafetyModel";
import type {VisionSystem} from "./environmentModel";
let initialized=false;
// GM-only post-move fallback for tokens without a native attached collider,
// windows (which must not cast opaque shadows), or host-side collision bypass.
export function setupArchitectureCollisionBackground(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  let epoch=0,revision=0,role="",identity="",system:VisionSystem|null=null;
  let meta:Metadata|null=null,shared:Item[]|null=null,local:Item[]|null=null;
  let positions=new Map<string,WallPoint>(),pending=new Map<string,CollisionCorrection>();
  let signature="",running=false,localSignature="",retry:ReturnType<typeof setTimeout>|undefined,failures=0;
  const enabled=()=>readPreferences().moduleStates[MODULE_IDS.VISION]===true;
  const active=()=>{
   if(role!=="GM"||!enabled()||!meta||!shared||!local||!system||isPaused(meta))return null;
   const state=parseArchitecture(meta[ARCHITECTURE_KEY]);
   if(!state?.native||!state.playerVision||state.autoVision===false||state.collisions===false)return null;
   if(nativeArchitectureGate({enabled:true,external:parseFogCompatibility(meta[FOG_COMPAT_KEY])==="external",meta,shared,local})!=="active"||nativeVisionProviderConflict(meta,shared,local))return null;
   return state;
  };
  const drain=async()=>{
   if(running||retry!==undefined||!pending.size)return;running=true;
   try{
    while(pending.size){
     const ticket=epoch,geometry=signature,room=OBR.room.id,batch=[...pending.values()];pending.clear();
     const current=()=>ticket===epoch&&geometry===signature&&room===OBR.room.id&&!!active();
     if(!current()||await OBR.player.getRole()!=="GM"||!current())continue;
     // Conditional updates avoid overwriting a newer movement or a deleted token.
     await OBR.scene.items.updateItems(i=>batch.some(c=>c.id===i.id),items=>{
      if(!current())return;
      for(const item of items){const c=batch.find(x=>x.id===item.id);if(c&&positions.has(item.id)&&sameCollisionPoint(item.position,c.attempted)&&sameCollisionPoint(positions.get(item.id)!,c.safe))item.position={...c.safe};}
     });
     failures=0;
    }
   }catch(error){
    console.warn("[TGM wall collision]",error);
    // Retry from the latest observed positions, never from an old batch.
    if(++failures<=3&&retry===undefined){const ticket=epoch;retry=setTimeout(()=>{retry=undefined;if(ticket===epoch)evaluate();},100*failures);}
   }
   finally{running=false;if(pending.size&&retry===undefined)void drain();}
  };
  const evaluate=()=>{
   const state=active();
   if(!state||!shared||!system){signature="";positions.clear();pending.clear();return;}
   const walls=collisionSegments(state),key=JSON.stringify([system,walls]);
   if(key!==signature){signature=key;positions.clear();pending.clear();}
   const tokens=shared.filter(i=>isSupportedTacticalTokenItem(i)&&!i.attachedTo&&(i.layer!=="PROP"||!!parseVision(i.metadata[visionProfileKey(system!)],system!))).map(i=>({id:i.id,position:i.position,elevation:elevationOf(readVision(i.metadata,system!))}));
   const result=reconcileCollisionMoves(positions,tokens,walls);positions=result.positions;
   pending=new Map(result.corrections.map(c=>[c.id,c]));void drain();
  };
  const refresh=async()=>{
   const ticket=++epoch,room=OBR.room.id;revision++;signature="";localSignature="";failures=0;if(retry!==undefined)clearTimeout(retry);retry=undefined;positions.clear();pending.clear();meta=null;shared=null;local=null;system=null;
   try{
    if(!await OBR.scene.isReady()||ticket!==epoch)return;
    const rev=revision;
    const [m,s,l,r,g]=await Promise.all([OBR.scene.getMetadata(),OBR.scene.items.getItems(),OBR.scene.local.getItems(),OBR.player.getRole(),readGameSystem()]);
    if(ticket!==epoch||room!==OBR.room.id)return;
    role=r;system=g;
    if(rev===revision){meta=m;shared=s;local=l;}else{meta??=m;shared??=s;local??=l;}
    evaluate();
   }catch(error){if(ticket===epoch)console.warn("[TGM wall collision setup]",error);}
  };
  subscribeSceneReady(()=>void refresh());
  subscribeSceneMetadata(m=>{revision++;meta=m;evaluate();});
  subscribeSceneItems(items=>{revision++;shared=items;evaluate();});
  OBR.scene.local.onChange(items=>{revision++;local=items;const next=providerItemFingerprint(items);if(next!==localSignature){localSignature=next;evaluate();}});
  subscribePlayerChange(p=>{const key=p.id+"/"+p.role;if(identity!==key){identity=key;role=p.role;void refresh();}});
  subscribeGameSystem(()=>void refresh());
  window.addEventListener("storage",e=>{if(e.key===null||e.key===STORAGE_KEYS.PREFERENCES)void refresh();});
  void refresh();
 });
}
