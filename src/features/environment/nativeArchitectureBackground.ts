import {nativePlayerLightOwned,nativeGreyOwned,nativePlayerVisualOwned,withNativeGeometry} from "./nativePlayerOwnership";
import OBR,{buildWall,type Item} from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribeSceneReady,subscribeSceneMetadata,subscribeSceneItems,subscribePlayerChange,subscribeSceneLocalItems} from "../../core/obr/sdkEvents";
import {ARCHITECTURE_KEY,parseArchitecture,type ArchitectureScene} from "./architectureModel";
import {FOG_COMPAT_KEY,parseFogCompatibility} from "./fogCompatibilityModel";
import {providerFingerprint,providerItemFingerprint} from "./visionProviderModel";
import {nativeArchitectureGate,nativeWallOwned,planNativeWalls,reconcileNativeWalls,NATIVE_WALL_OWNER,NATIVE_WALL_STATUS,verifiedDoorDelta,doorDependentVisual,type NativeWallPlan,type NativeArchitectureStatus} from "./nativeArchitectureModel";
import {createRenderQueue,createRenderRecovery} from "./environmentRenderQueue";
let initialized=false;
let verified:{room:string;state:ArchitectureScene}|undefined;
const remember=(state:ArchitectureScene)=>{verified={room:OBR.room.id,state};};
const buildNativeWall=(p:NativeWallPlan)=>buildWall().name("TGM native obstacle").position(p.position).points(p.points).doubleSided(p.doubleSided).blocking(p.blocking).visible(p.visible).layer("FOG").zIndex(p.zIndex).disableAutoZIndex(true).locked(true).disableHit(true).metadata({[NATIVE_WALL_OWNER]:p.signature}).build();
// Both background queues already hold withNativeGeometry. If vision gets
// the door metadata first it may apply the same verified transition itself.
export async function reconcileDoorWalls(state:ArchitectureScene,local:Item[],current:()=>boolean){
 const delta=verifiedDoorDelta(verified?.room===OBR.room.id?verified.state:undefined,state,local);
 if(!delta)return null;
 if(!current())return null;
 const dependent=local.filter(doorDependentVisual).map(i=>i.id);
 if(dependent.length&&(delta.add.length||delta.remove.length))await OBR.scene.local.deleteItems(dependent);
 if(!current())return null;
 if(delta.add.length)await OBR.scene.local.addItems(delta.add.map(buildNativeWall));
 if(!current())return null;
 if(delta.remove.length)await OBR.scene.local.deleteItems(delta.remove);
 if(!current())return null;
 const actual=await OBR.scene.local.getItems();if(!current())return null;
 const check=reconcileNativeWalls(actual,planNativeWalls(state));
 if(check.add.length||check.remove.length)throw Error("door wall readback mismatch");
 remember(state);return actual;
}
export function setupNativeArchitectureBackground(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  let epoch=0,metaSeen="",sharedSeen="",localSeen="",identity="",statusSeen="",sceneAvailable=true;
  const enabled=()=>readPreferences().moduleStates[MODULE_IDS.VISION]===true;
  const publish=(status:NativeArchitectureStatus,count=0)=>{
   const value=JSON.stringify({room:OBR.room.id,status,count});
   if(value===statusSeen)return;statusSeen=value;
   try{localStorage.setItem(NATIVE_WALL_STATUS,value);}catch{/* local diagnostic only */}
  };
  const clean=async(items:Item[],current:()=>boolean)=>{
   const lightIds=items.filter(nativePlayerLightOwned).map(i=>i.id);
   if(lightIds.length&&current())await OBR.scene.local.deleteItems(lightIds);
   const greyIds=items.filter(nativeGreyOwned).map(i=>i.id);if(greyIds.length&&current())await OBR.scene.local.deleteItems(greyIds);
   const ids=items.filter(nativeWallOwned).map(i=>i.id);
   if(ids.length&&current())await OBR.scene.local.deleteItems(ids);
  };
  const queue=createRenderQueue(async valid=>withNativeGeometry(async()=>{
   const scene=epoch,room=OBR.room.id,same=()=>sceneAvailable&&scene===epoch&&room===OBR.room.id,current=()=>valid()&&same();
   let added:Item[]=[];
   try{
    if(!await OBR.scene.isReady()||!current())return;
    const [meta,shared,local]=await Promise.all([OBR.scene.getMetadata(),OBR.scene.items.getItems(),OBR.scene.local.getItems()]);
    if(!current())return;
    const state=parseArchitecture(meta[ARCHITECTURE_KEY]);
    const status=state?nativeArchitectureGate({enabled:enabled()&&state.native===true,external:parseFogCompatibility(meta[FOG_COMPAT_KEY])==="external",meta,shared,local}):"error";
    if(status!=="active"||!state){verified=undefined;await clean(local,current);if(current())publish(status);recovery.reset();return;}
    const plans=planNativeWalls(state),delta=reconcileNativeWalls(local,plans);
    if(delta.add.length||delta.remove.length){const updated=await reconcileDoorWalls(state,local,current);if(!current())return;if(updated){publish("active",plans.length);recovery.reset();return;}}
    if(delta.add.length||delta.remove.length){const ids=local.filter(nativePlayerVisualOwned).map(i=>i.id);if(ids.length&&current())await OBR.scene.local.deleteItems(ids);if(!current())return;}
    // Add replacements before removing obsolete walls to avoid a transient
    // opening when editing geometry. No LIGHT or fog setting is created here.
    if(delta.add.length){
     added=delta.add.map(buildNativeWall);
     if(!current()||!enabled())return;
     await OBR.scene.local.addItems(added);
     if(!current()||!enabled()){if(same())await clean(added,same);return;}
    }
    if(delta.remove.length&&current())await OBR.scene.local.deleteItems(delta.remove);
    if(current()){remember(state);publish("active",plans.length);recovery.reset();}
   }catch(error){
    verified=undefined;
    if(same()){try{const local=await OBR.scene.local.getItems(i=>nativeWallOwned(i)||nativePlayerVisualOwned(i));if(same())await clean(local,same);}catch{/* retry on bounded recovery */}if(current()){publish("error");recovery.fail();}}
    throw error;
   }
  }),error=>console.warn("[TGM native architecture]",error),60);
  const recovery=createRenderRecovery(()=>queue.schedule(true));
  const refresh=(hard=false)=>{if(sceneAvailable)queue.schedule(hard);};
  const fingerprint=(items:Item[])=>JSON.stringify([providerItemFingerprint(items),items.filter(nativeWallOwned).map(i=>[i.id,i.metadata[NATIVE_WALL_OWNER],i.position,i.rotation,i.scale,i.visible,i.zIndex,i.layer,"points" in i?i.points:null,"blocking" in i?i.blocking:null,"doubleSided" in i?i.doubleSided:null])]);
  subscribeSceneReady(ready=>{verified=undefined;sceneAvailable=ready;epoch++;metaSeen=sharedSeen=localSeen=statusSeen="";publish("unknown");recovery.reset();queue.invalidate();refresh(true);});
  subscribeSceneMetadata(meta=>{const next=JSON.stringify([meta[ARCHITECTURE_KEY],meta[FOG_COMPAT_KEY],providerFingerprint(meta)]);if(next!==metaSeen){metaSeen=next;refresh(true);}});
  subscribeSceneItems(items=>{const next=providerItemFingerprint(items);if(next!==sharedSeen){sharedSeen=next;refresh(true);}});
  subscribeSceneLocalItems(items=>{const next=fingerprint(items);if(next!==localSeen){localSeen=next;refresh();}});
  subscribePlayerChange(player=>{const next=player.id+"/"+player.role;if(next!==identity){verified=undefined;identity=next;refresh(true);}});
  window.addEventListener("storage",e=>{if(e.key===null||e.key===STORAGE_KEYS.PREFERENCES)refresh(true);});
  publish("unknown");refresh(true);
 });
}
