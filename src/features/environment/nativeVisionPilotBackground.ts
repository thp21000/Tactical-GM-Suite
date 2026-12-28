import {ARCHITECTURE_KEY,parseArchitecture} from "./architectureModel";
import {elevationOf} from "./architectureElevationModel";
import OBR,{buildLight,type Item} from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribeSceneReady,subscribeSceneMetadata,subscribeSceneItems,subscribePlayerChange,subscribeSceneGrid,subscribeSceneFog,subscribeSceneLocalItems} from "../../core/obr/sdkEvents";
import {readGameSystem,subscribeGameSystem} from "../../core/preferences/roomGameSystem";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {readEmbeddedStatToken} from "../stats/services/statTokenSceneLinks";
import {clearRoomVisionRequest,watchVisionStop} from "./visionSafetyService";
import {hasActiveVision,readVision} from "./visionProfileModel";
import {isPaused,PAUSE_KEY} from "./environmentSafetyModel";
import {hasSmokeConfiguration,providerFingerprint,providerItemFingerprint} from "./visionProviderModel";
import {FOG_COMPAT_KEY,parseFogCompatibility} from "./fogCompatibilityModel";
import {readFogFilled,localFogSignature} from "./fogCompatibilityService";
import {createRenderQueue,createRenderRecovery} from "./environmentRenderQueue";
import {NATIVE_PILOT_REQUEST,NATIVE_PILOT_STATUS,NATIVE_PILOT_OWNER,parseNativePilot,nativePilotOwned,nativePilotPlan,type NativePilotRequest} from "./nativeVisionPilotModel";
// Include Smoke-tagged POST_PROCESS effects as well as native fog items.
async function readPilotItems(){try{return await OBR.scene.local.getItems(i=>i.type==="WALL"||i.type==="LIGHT"||i.layer==="FOG"||hasSmokeConfiguration({},[i]));}catch{return null;}}
let initialized=false;
export function setupNativeVisionPilotBackground(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  let epoch=0,timer:ReturnType<typeof setTimeout>|undefined,localSeen="",metaSeen="",roleSeen="",playerSeen="";
  const request=()=>{try{return parseNativePilot(localStorage.getItem(NATIVE_PILOT_REQUEST),Date.now());}catch{return null;}};
  const enabled=()=>readPreferences().moduleStates[MODULE_IDS.VISION]===true;
  const clearTimer=()=>{if(timer!==undefined)clearTimeout(timer);timer=undefined;};
  const clearRequest=(nonce?:string)=>clearRoomVisionRequest(NATIVE_PILOT_REQUEST,OBR.room.id,nonce);
  const publish=(req:NativePilotRequest,state:string)=>{try{localStorage.setItem(NATIVE_PILOT_STATUS,JSON.stringify({room:req.room,nonce:req.nonce,state}));}catch{/* local only */}};
  const sourceState=(items:Item[],id:string,system:Awaited<ReturnType<typeof readGameSystem>>)=>{
   const source=items.find(i=>i.id===id&&i.visible===true&&isSupportedTacticalTokenItem(i));
   const stat=source?readEmbeddedStatToken(source):undefined;
   const token=source&&!stat?.isHiddenFromPlayers&&hasActiveVision(source.metadata,system)?{visible:true,profile:readVision(source.metadata,system),conditions:(stat?.conditions??[]).map(c=>({id:c.id,conditionId:c.conditionId}))}:null;
   return {source,token};
  };
  const clean=async(items:Item[],current:()=>boolean)=>{
   const ids=items.filter(nativePilotOwned).map(i=>i.id);
   if(ids.length&&current())await OBR.scene.local.deleteItems(ids);
  };
  const queue=createRenderQueue(async valid=>{
   const room=OBR.room.id,scene=epoch,sameScene=()=>scene===epoch&&room===OBR.room.id,scope=()=>valid()&&sameScene();
   const req=request(),current=()=>scope()&&!!req&&request()?.nonce===req.nonce&&enabled();
   clearTimer();
   if(req&&req.room===room)timer=setTimeout(()=>queue.schedule(true),Math.max(1,req.expires-Date.now()+1));
   try{
    if(!scope()||!await OBR.scene.isReady()||!scope())return;
    const local=await readPilotItems();if(!scope())return;
    if(local===null)throw Error("native pilot local read");
    if(!req||req.room!==room||!enabled()||await OBR.player.getRole()!=="GM"){
     await clean(local,scope);if(req&&req.room===room&&scope()){publish(req,"inactive");clearRequest(req.nonce);}recovery.reset();return;
    }
    if(!current())return;
    const [meta,items,filled,dpi,scale,system]=await Promise.all([OBR.scene.getMetadata(),OBR.scene.items.getItems(),readFogFilled(),OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),readGameSystem()]);
    if(!current())return;
    const {source,token}=sourceState(items,req.token,system);
    const plan=nativePilotPlan({gm:true,enabled:enabled(),paused:isPaused(meta)||parseArchitecture(meta[ARCHITECTURE_KEY])?.playerVision===true,external:parseFogCompatibility(meta[FOG_COMPAT_KEY])==="external"||hasSmokeConfiguration(meta,[...items,...local]),filled,foreignLights:[...items,...local].filter(i=>i.type==="LIGHT"&&!nativePilotOwned(i)).length,token,system,grid:{dpi,rawScale:scale.raw},cells:req.cells});
    if(!plan.ok||!source||![source.position.x,source.position.y].every(Number.isFinite)){
     await clean(local,scope);
     if(current()){publish(req,plan.ok?"token":plan.reason);clearRequest(req.nonce);}recovery.reset();return;
    }
    const owned=local.filter(nativePilotOwned),tag=req.nonce+"/"+String(plan.radius)+"/"+source.id+"/"+elevationOf(token!.profile);
    if(owned.length===1&&owned[0].metadata[NATIVE_PILOT_OWNER]===tag&&owned[0].attachedTo===source.id&&owned[0].zIndex===elevationOf(token!.profile)){if(current()&&await OBR.player.getRole()==="GM"&&current()){publish(req,"active");recovery.reset();}else if(sameScene()){await clean(owned,sameScene);queue.schedule(true);}return;}
    await clean(local,scope);
    // Recheck local provider lights, role and fog immediately before creating a local light.
    const [fresh,role,fog,sceneMeta,freshItems]=await Promise.all([readPilotItems(),OBR.player.getRole(),readFogFilled(),OBR.scene.getMetadata(),OBR.scene.items.getItems()]);
    if(!current())return;
    if(fresh===null||fresh.some(i=>i.type==="LIGHT")||role!=="GM"||fog!==true||isPaused(sceneMeta)||parseArchitecture(sceneMeta[ARCHITECTURE_KEY])?.playerVision===true||(parseFogCompatibility(sceneMeta[FOG_COMPAT_KEY])==="external"||hasSmokeConfiguration(sceneMeta,[...freshItems,...fresh]))){
     publish(req,"inactive");clearRequest(req.nonce);queue.schedule(true);return;
    }
    const latest=sourceState(freshItems,req.token,system);
    const latestPlan=nativePilotPlan({gm:role==="GM",enabled:enabled(),paused:isPaused(sceneMeta),external:parseFogCompatibility(sceneMeta[FOG_COMPAT_KEY])==="external",filled:fog,foreignLights:freshItems.filter(i=>i.type==="LIGHT").length,token:latest.token,system,grid:{dpi,rawScale:scale.raw},cells:req.cells});
    if(!latestPlan.ok||!latest.source||![latest.source.position.x,latest.source.position.y].every(Number.isFinite)){
     publish(req,latestPlan.ok?"token":latestPlan.reason);clearRequest(req.nonce);return;
    }
    if(latestPlan.radius!==plan.radius||elevationOf(latest.token!.profile)!==elevationOf(token!.profile)){queue.schedule(true);return;}
    const item=buildLight().name("TGM native fog test").position(latest.source.position).attachedTo(source.id).disableAttachmentBehavior(["SCALE","COPY"]).sourceRadius(0).attenuationRadius(plan.radius).falloff(0).innerAngle(360).outerAngle(360).lightType("PRIMARY").zIndex(elevationOf(latest.token!.profile)).disableAutoZIndex(true).locked(true).disableHit(true).metadata({[NATIVE_PILOT_OWNER]:tag}).build();
    if(!current())return;
    await OBR.scene.local.addItems([item]);
    if(current()&&await OBR.player.getRole()==="GM"&&current()){publish(req,"active");recovery.reset();}
    else if(sameScene()){await clean([item],sameScene);queue.schedule(true);}
   }catch(error){
    if(scope()){
     if(req&&current()){publish(req,"error");clearRequest(req.nonce);}
     try{const remaining=await readPilotItems();if(remaining&&scope())await clean(remaining,scope);}catch{/* bounded cleanup retry */}
     if(scope())recovery.fail();
    }
    throw error;
   }
  },error=>console.warn("[TGM native vision pilot]",error),60);
  const recovery=createRenderRecovery(()=>queue.schedule(true));
  const stop=()=>{clearRequest();clearTimer();recovery.reset();queue.schedule(true);};
  watchVisionStop(stop);
  subscribeSceneReady(()=>{epoch++;localSeen="";metaSeen="";stop();});
  subscribePlayerChange(player=>{const changed=roleSeen!==""&&(roleSeen!==player.role||playerSeen!==player.id);roleSeen=player.role;playerSeen=player.id;if(changed||player.role!=="GM")stop();});
  subscribeSceneMetadata(meta=>{const next=JSON.stringify([meta[FOG_COMPAT_KEY],meta[PAUSE_KEY],meta[ARCHITECTURE_KEY],providerFingerprint(meta)]);if(next!==metaSeen){metaSeen=next;if(request())queue.schedule(true);}});
  // Relevant source/profile changes invalidate in-flight work; unrelated
  // movement and tracker counters do not continually restart the pilot.
  let sourceSeen="";
  subscribeSceneItems(items=>{
   const req=request();if(!req){sourceSeen="";return;}
   const source=items.find(i=>i.id===req.token);
   const stat=source?readEmbeddedStatToken(source):undefined;
   const next=JSON.stringify([req.nonce,source?.visible,source?.type,source?.layer,source?.metadata["fr.quentin.tactical-gm-suite/environment/vision/PF2E"],source?.metadata["fr.quentin.tactical-gm-suite/environment/vision/DND5E"],source?.metadata["fr.quentin.tactical-gm-suite/environment/vision/GENERIC"],stat?.isHiddenFromPlayers,(stat?.conditions??[]).map(c=>[c.id,c.conditionId]),items.filter(i=>i.type==="LIGHT").map(i=>i.id).sort(),providerItemFingerprint(items)]);
   if(next!==sourceSeen){sourceSeen=next;queue.schedule(true);}
  });
  subscribeSceneGrid(()=>{if(request())queue.schedule(true);});
  subscribeSceneFog(()=>{if(request())queue.schedule(true);});
  subscribeSceneLocalItems(items=>{const next=localFogSignature(items)+providerItemFingerprint(items);if(next!==localSeen){localSeen=next;if(request()||items.some(nativePilotOwned))queue.schedule();}});
  subscribeGameSystem(()=>{if(request())queue.schedule(true);});
  window.addEventListener("storage",e=>{if(e.key===null||e.key===NATIVE_PILOT_REQUEST){recovery.reset();queue.schedule(true);}else if(e.key===STORAGE_KEYS.PREFERENCES&&!enabled())stop();});
  // No pilot resumes after a reload; remove only our own local test items.
  stop();
 });
}
