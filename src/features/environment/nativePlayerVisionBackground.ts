import {reconcileDoorWalls} from "./nativeArchitectureBackground";
import {renderTelemetry} from "./renderTelemetry";
import type {RenderCounter} from "./renderTelemetryModel";
import {movingProjection} from "./lightBeamMotion";
import {movingVisionTag,movingVisionClock,MOVING_VISION_INTERVAL} from "./nativeMovingLightVision";
import {reducedMotion,watchMotion} from "./environmentLocalSafety";
import {planLightVision,mechanicalEmitterCarriers,directVisionCounts,directLightVisionAllowed,daylightSecondaryEmitters,daylightTokenBudget,nativeMotionLights,uncoveredPatchEmitters} from "./nativeLightVisionModel";
import {ruleZones,planZoneVision,createZoneEmitterLimit,MAX_ZONE_VISION_PATCHES} from "./nativeZoneVisionModel";
import {nativeFogAmbient,nativeSceneMagic} from "./nativeAmbientModel";
import {planNativeAppearance,reconcileNativeAppearance} from "./nativeVisionAppearanceModel";
import {MAX_CONTINUOUS_LIT_PATCHES,MAX_LIT_PATCHES} from "./nativeMixedLightModel";
import {planNativeEmitters,reconcileNativeEmitters} from "./nativeEmitterModel";
import OBR,{buildLight,buildEffect,isEffect,isLight} from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribeSceneReady,subscribeSceneMetadata,subscribeSceneItems,subscribePlayerChange,subscribeSceneLocalItems,subscribeSceneFog,subscribeSceneGrid} from "../../core/obr/sdkEvents";
import {readGameSystem,subscribeGameSystem} from "../../core/preferences/roomGameSystem";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {readTokenPlayerAssignment} from "../../core/tokens/tokenPlayerAssignment";
import {readEmbeddedStatToken} from "../stats/services/statTokenSceneLinks";
import {activateNativeVisionScene} from "./architectureService";
import {ARCHITECTURE_KEY,parseArchitecture,shouldAutoActivateVision} from "./architectureModel";
import {FOG_COMPAT_KEY,parseFogCompatibility} from "./fogCompatibilityModel";
import {isPaused,PAUSE_KEY} from "./environmentSafetyModel";
import {nativeWallSegments,readFogFilled} from "./fogCompatibilityService";
import {VISION_AMBIENT_KEY,parseVision,visionProfileKey,hasActiveVision} from "./visionProfileModel";
import {effectiveEnvironment,CONTEXT_ACTIVE_KEY,CONTEXT_CONFIG_KEY} from "./contextAmbienceModel";
import {ZONE_SCENE_KEY,parseZones} from "./zoneModel";
import {isLightDaytime,scheduledLights} from "./lightDayPolicy";
import {shapeEmitter} from "./lightCarrierGeometry";
import {lightingItemSignature} from "./lightResolutionFingerprint";
import {LIGHT_SCENE_KEY,parseLights,emptyLights,extendedLightVision} from "./lightModel";
import {nativePlayerGate,planPlayerSources,gmVisionObservers,gmVisionPlans,nativeVisionMotionNeedsReplan,nativeObserverBudget,reconcilePlayerLights,reconcileMovingPlayerLights,reusableFixedPatch,type NativePlayerState} from "./nativePlayerVisionModel";
import {nativePlayerOwned,nativeGreyOwned,nativePlayerVisualOwned,nativePlayerLightOwned,NATIVE_EMITTER_OWNER,NATIVE_GREY_OWNER,NATIVE_PLAYER_OWNER,NATIVE_PLAYER_STATUS,withNativeGeometry} from "./nativePlayerOwnership";
import {providerFingerprint,providerItemFingerprint} from "./visionProviderModel";
import {nativeVisualFingerprint} from "./nativeVisualFingerprint";
import {verifyNativeRender} from "./nativeRenderVerification";
import {createRenderQueue,createRenderRecovery,createRenderDeadline} from "./environmentRenderQueue";
let initialized=false;
export function setupNativePlayerVisionBackground(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  let beamTimer:ReturnType<typeof setTimeout>|undefined;
  const stopBeamTimer=()=>{if(beamTimer!==undefined)clearTimeout(beamTimer);beamTimer=undefined;};
  let trackedLights=emptyLights();
  let epoch=0,identity="",metaSeen="",sharedSeen="",motionSeen="",localSeen="",statusSeen="",trackPositions=false,sceneAvailable=true,resetVisuals=true;
  const enabled=()=>readPreferences().moduleStates[MODULE_IDS.VISION]===true;
  const publish=(state:NativePlayerState,count=0,brightPatches=0,dimPatches=0,block?:string,observerBudget?:number,atBudget=false,zonePatches?:number,litPatches?:number,directSources?:Record<string,number>,sourceSummary?:{observers:number;eligibleInDim:number;emitters:number},litBudget=MAX_LIT_PATCHES,roomBlocked?:string[])=>{if(state==="error")renderTelemetry.increment("vision","errors");const value=JSON.stringify({room:OBR.room.id,state,count,brightPatches,dimPatches,...(block?{block}:{}),...(observerBudget===undefined?{}:{observerBudget,atBudget}),...(zonePatches===undefined?{}:{zonePatches,litPatches,zoneBudget:MAX_ZONE_VISION_PATCHES,litBudget}),...(directSources?{directSources}:{}),...(sourceSummary?{sourceSummary}:{}),...(roomBlocked?{roomBlocked}:{})});if(value===statusSeen)return;statusSeen=value;try{localStorage.setItem(NATIVE_PLAYER_STATUS,value);}catch{/* diagnostic only */}};
  const count=<T,>(key:RenderCounter,call:()=>Promise<T>)=>{renderTelemetry.increment("vision",key);return call();};
  const clean=async(current:()=>boolean)=>{if(!current())return;const local=await count("reads",()=>OBR.scene.local.getItems(nativePlayerVisualOwned));const lights=local.filter(nativePlayerLightOwned),effects=local.filter(nativeGreyOwned);if(lights.length&&current())await count("deletes",()=>OBR.scene.local.deleteItems(lights.map(i=>i.id)));if(effects.length&&current())await count("deletes",()=>OBR.scene.local.deleteItems(effects.map(i=>i.id)));};
  const queue=createRenderQueue(async valid=>withNativeGeometry(async()=>{
   stopBeamTimer();renderTelemetry.increment("vision","runs");
   const scene=epoch,room=OBR.room.id,same=()=>sceneAvailable&&scene===epoch&&room===OBR.room.id,current=()=>same()&&valid();
   try{
    if(!current()||!await OBR.scene.isReady()||!current())return;
    const [meta,shared,initialLocal,filled,role,self,system,dpi,scale]=await Promise.all([OBR.scene.getMetadata(),OBR.scene.items.getItems(),count("reads",()=>OBR.scene.local.getItems()),readFogFilled(),OBR.player.getRole(),OBR.player.getId(),readGameSystem(),OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);
    if(!current())return;
    // Do not reuse the previous identity's local sources, even when a
    // different viewer's fixed disk happens to have the same signature.
    let local=initialLocal;
    if(resetVisuals){
     const ids=local.filter(nativePlayerVisualOwned).map(i=>i.id);
     if(ids.length&&current())await count("deletes",()=>OBR.scene.local.deleteItems(ids));
     if(!current())return;
     local=await count("reads",()=>OBR.scene.local.getItems());if(!current())return;
     if(local.some(nativePlayerVisualOwned)){publish("error");recovery.fail();return;}
     resetVisuals=false;
    }
    const env=effectiveEnvironment(meta);
    deadline.update(env.context?.expiresAt??null);
    const state=parseArchitecture(meta[ARCHITECTURE_KEY]);
    // The same observer geometry at noon, dusk and night in default automatic mode.
    // Solar rendering and artificial light relief are handled independently.
    const ambient=nativeFogAmbient(meta),magicalDarkness=nativeSceneMagic(meta,ambient);
    const lightState=scheduledLights(parseLights(meta[LIGHT_SCENE_KEY]),isLightDaytime(meta));
    const zones=ruleZones(parseZones(meta[ZONE_SCENE_KEY])),zoned=zones.zones.length>0;
    trackedLights=nativeMotionLights(lightState,ambient,zoned);
    // Auto-following map geometry can lag the actual map transform. Do not
    // reveal from an unverified moving mask.
    const unsupportedZone=zones.zones.some(z=>z.mapAnchor?.auto);
    const gm=role==="GM";
    const activeCount=shared.filter(i=>isSupportedTacticalTokenItem(i)&&hasActiveVision(i.metadata,system)).length;
    if(gm&&enabled()&&shouldAutoActivateVision(state,activeCount,filled,isPaused(meta))){
     // Metadata events invalidate render generations during the two-step scene
     // activation. Use the scene/identity scope instead of the render ticket.
     const scope=()=>same()&&enabled();
     const result=await activateNativeVisionScene(scope,true);
     if(!scope())return;
     if(result.status==="requested"){queue.schedule(true);return;}
     await clean(scope);
     if(scope())publish(result.status==="ambient"?"ambient":result.status==="off"?"off":result.status==="error"?"error":"provider",0,0,0,result.status);
     if(result.status==="error")recovery.fail();else recovery.reset();
     return;
    }
    const gate=()=>nativePlayerGate({enabled:enabled(),role,allowGM:true,state,paused:isPaused(meta),filled,external:parseFogCompatibility(meta[FOG_COMPAT_KEY])==="external",meta,shared,local,ambient,mixed:!!env.context||unsupportedZone});
    let status=gate();
    if(status==="walls"&&state){const updated=await reconcileDoorWalls(state,local,current);if(!current())return;if(updated){local=updated;status=gate();}}
    if(status!=="active"){await clean(current);if(current())publish(status);recovery.reset();return;}
    renderTelemetry.increment("vision","reconciles");
    const rawObservers=shared.filter(isSupportedTacticalTokenItem).flatMap(i=>{
     const assignment=readTokenPlayerAssignment(i),profile=parseVision(i.metadata[visionProfileKey(system)],system),stat=readEmbeddedStatToken(i);
     if(!profile||(!gm&&!assignment?.playerId))return [];
     return [{id:i.id,visible:i.visible,configured:true,assignment,profile,conditions:(stat?.conditions??[]).map(c=>({id:c.id,conditionId:c.conditionId})),position:i.position,rotation:i.rotation,hidden:stat?.isHiddenFromPlayers===true}];
    });
    const observers=gm?gmVisionObservers(rawObservers,self):rawObservers;
    const viewerCurrent=async()=>enabled()&&current()&&await OBR.player.getRole()===role&&await OBR.player.getId()===self&&current();
    const grid={dpi,rawScale:scale.raw};
    const lightCarriers=shared.filter(isSupportedTacticalTokenItem).map(i=>{
     const profile=parseVision(i.metadata[visionProfileKey(system)],system),stat=readEmbeddedStatToken(i);
     return {id:i.id,position:i.position,rotation:i.rotation,visible:i.visible,hidden:stat?.isHiddenFromPlayers===true,playerId:readTokenPlayerAssignment(i)?.playerId,elevation:profile?.elevation};
    });
    const shapeCarriers=shared.flatMap(i=>{if(i.type!=="SHAPE"||i.layer!=="DRAWING"&&i.layer!=="PROP"||!i.visible)return [];const emitter=shapeEmitter(i);return emitter?[{id:i.id,position:i.position,rotation:i.rotation,visible:true,emitter}]:[];});
    const frozen=reducedMotion(),motion={seconds:movingVisionClock(Date.now()),frozen};
    const wallSegments=lightState.lights.some(l=>l.enabled&&(extendedLightVision(l)||movingProjection(l.projection)||l.anchor.kind==="shape"))?nativeWallSegments(shared,local):null;
    const sharing=state?.sharing??"individual";
    const sightLimit=state?.sightLimit;
    // Dim planning validates authorization, effective conditions and vision range
    // even for normal-sight tokens that currently stand in complete darkness.
    const roomObservers=planPlayerSources(observers,self,system,grid,sharing,"dim",false,[],sightLimit,nativeObserverBudget(false,false));
    const mechanicalCarriers=[...mechanicalEmitterCarriers(lightCarriers),...shapeCarriers];
    // Load the room planner only for scenes with active lights. Keep its
    // geometry out of the initial background bundle, with no ungated fallback.
    const roomLights=state&&roomObservers.length&&lightState.lights.some(l=>l.enabled&&l.intensity>0)
     ?(await import("./nativeLightRoomGate")).roomConnectedLights(lightState,state,roomObservers,mechanicalCarriers)
     :{scene:emptyLights(),blocked:lightState.lights.filter(l=>l.enabled&&l.intensity>0&&l.vision).map(l=>l.id)};
    if(!current())return;
    const emitters=planNativeEmitters(roomLights.scene,mechanicalCarriers,grid,{motion,walls:wallSegments,zones:parseZones(meta[ZONE_SCENE_KEY])});
    // Uniform night can use the full local light budget; the zoned fallback remains bounded.
    const budget=nativeObserverBudget(zoned,false);
    const directCandidates=planLightVision(roomLights.scene,grid,gm,directLightVisionAllowed(ambient,zoned,magicalDarkness),budget,sightLimit,lightCarriers,self,wallSegments,motion);
    const tokenBudget=daylightTokenBudget(budget,directCandidates.length,ambient,zoned);
    let atBudget=false;
    const recordBudget=(plans:ReturnType<typeof planPlayerSources>)=>{if(plans.length>=tokenBudget)atBudget=true;return plans;};
    let dimCache:ReturnType<typeof planPlayerSources>|undefined;
    const dimPlans=()=>dimCache??=recordBudget(roomObservers.slice(0,budget));
    const zonePlans=zoned&&state?planZoneVision({bright:recordBudget(planPlayerSources(observers,self,system,grid,sharing,"bright",false,[],sightLimit,budget)),dim:dimPlans(),dark:recordBudget(planPlayerSources(observers,self,system,grid,sharing,"dark",false,[],sightLimit,budget)),magic:recordBudget(planPlayerSources(observers,self,system,grid,sharing,"dark",true,[],sightLimit,budget))},zones,ambient??"dark",state,magicalDarkness):[];
    const basePlans=zoned?zonePlans:recordBudget(planPlayerSources(observers,self,system,grid,sharing,ambient??"bright",magicalDarkness,emitters,sightLimit,tokenBudget));
    const reserved=zoned?0:Math.min(directCandidates.length,Math.max(0,budget-tokenBudget));
    const patchEmitters=zoned?emitters:uncoveredPatchEmitters(emitters,directCandidates.slice(0,reserved));
    const usePatches=(zoned||ambient==="dark")&&patchEmitters.length>0&&!magicalDarkness;
    trackPositions=nativeVisionMotionNeedsReplan(zoned,usePatches)||trackedLights.lights.some(l=>l.enabled&&l.intensity>0);
    const remaining=Math.max(0,budget-basePlans.length-reserved);
    // Expensive mixed-light coverage is needed only for a dark/zoned scene
    // with an eligible emitter that is not already covered by direct vision.
    const patchPlanner=usePatches&&state?await import("./nativeLitPatchPlanner"):null;
    if(!current())return;
    const patchCandidates=patchPlanner&&state?(zoned?patchPlanner.planFixedLitPatches(dimPlans(),emitters,{...state,nativeLighting:true,magicalDarkness:undefined},createZoneEmitterLimit(zones)):patchPlanner.planContinuousLitPatches(dimPlans(),patchEmitters,state,remaining)):[];
    const patches=patchCandidates;
    if(usePatches&&!zoned&&(remaining===0||patches.length>=remaining))atBudget=true;
    const directLights=directCandidates.slice(0,Math.max(0,budget-basePlans.length-patches.length));
    if(directLights.length<directCandidates.length)atBudget=true;
    const combined=[...basePlans,...patches,...directLights];
    const plans=gm?gmVisionPlans(combined):combined,delta=reconcileMovingPlayerLights(local,plans);
    const appearance=ambient==="dark"||zoned?planNativeAppearance(plans,gm):null,grey=reconcileNativeAppearance(local,appearance);
    // Secondary lighting is only useful in uniform dim ambient light.
    const expectedEmitters=daylightSecondaryEmitters(emitters,directLights,ambient,zoned,!!sightLimit,plans.length>0);
    const secondary=reconcileNativeEmitters(local,expectedEmitters);
    if(!await viewerCurrent())return;
    const obsolete=[...secondary.remove,...delta.remove,...grey.remove];
    if(obsolete.length&&current())await count("deletes",()=>OBR.scene.local.deleteItems(obsolete));
    if(!current())return;
    if(appearance&&grey.add){if(!await viewerCurrent())return;await count("adds",()=>OBR.scene.local.addItems([buildEffect().name("TGM native night vision").effectType("VIEWPORT").sksl(appearance.shader).uniforms(appearance.uniforms).layer("POST_PROCESS").blendMode("SATURATION").locked(true).disableHit(true).metadata({[NATIVE_GREY_OWNER]:true}).build()]));if(!current()){if(same())await clean(same);return;}}
    if(appearance&&grey.update&&current()){if(!await viewerCurrent())return;const id=grey.update;await count("updates",()=>OBR.scene.local.updateItems([id],items=>{for(const item of items)if(isEffect(item)&&nativeGreyOwned(item))item.uniforms=appearance.uniforms;}));if(!current()){if(same())await clean(same);return;}}
    if(delta.update.length){
     if(!await viewerCurrent())return;
     const byId=new Map(delta.update.map(u=>[u.id,u]));
     let applied=0;
     renderTelemetry.increment("vision","updates");
     await OBR.scene.local.updateItems(i=>byId.has(i.id),items=>{
      if(!current())return;
      for(const item of items){
       const u=byId.get(item.id);
       if(!u||!isLight(item)||item.metadata[NATIVE_PLAYER_OWNER]!==u.previousSignature||!reusableFixedPatch(item,u.plan))continue;
       // Position, radius and ownership signature change together; never
       // animate/interpolate between separately validated visibility disks.
       item.position={...u.plan.position};item.rotation=u.plan.rotation;item.attenuationRadius=u.plan.radius;
       item.metadata[NATIVE_PLAYER_OWNER]=u.plan.signature;applied++;
      }
     });
     if(!current()||!enabled()){if(same())await clean(same);return;}
     if(applied!==delta.update.length){await clean(current);if(current()){publish("error");recovery.fail();}return;}
    }
    if(delta.add.length){
     // Local GM or player sources only. Recheck role and scene epoch after async reads.
     if(!await viewerCurrent())return;
     const created=delta.add.map(p=>{const builder=buildLight().name(gm?"TGM GM vision":p.fixed?"TGM lit area":"TGM player vision").position(p.position).rotation(p.rotation).sourceRadius(0).attenuationRadius(p.radius).falloff(p.falloff??0).innerAngle(p.innerAngle??p.angle).outerAngle(p.angle).lightType(p.lightType).zIndex(p.zIndex).disableAutoZIndex(true).locked(true).disableHit(true).metadata({[NATIVE_PLAYER_OWNER]:p.signature});if(!p.fixed)builder.attachedTo(p.tokenId).disableAttachmentBehavior(p.gmAttached?["SCALE","COPY","VISIBLE"]:["SCALE","COPY"]);return builder.build();});
     if(!current())return;await count("adds",()=>OBR.scene.local.addItems(created));
     if(!current()||!enabled()){if(same())await clean(same);return;}
    }
    if(secondary.add.length&&current()){
     if(!await viewerCurrent())return;
     const created=secondary.add.map(p=>{const builder=buildLight().name("TGM native secondary light").position(p.position).rotation(p.rotation).sourceRadius(0).attenuationRadius(p.radius).falloff(p.falloff??0).innerAngle(p.innerAngle??p.angle).outerAngle(p.angle).lightType("SECONDARY").zIndex(p.zIndex).disableAutoZIndex(true).locked(true).disableHit(true).metadata({[NATIVE_EMITTER_OWNER]:p.signature});if(p.tokenId)builder.attachedTo(p.tokenId).disableAttachmentBehavior(["SCALE","COPY"]);return builder.build();});
     if(!current())return;await count("adds",()=>OBR.scene.local.addItems(created));if(!current()||!enabled()){if(same())await clean(same);return;}
    }
    if(current()){
     const changed=obsolete.length||delta.add.length||delta.update.length||secondary.add.length||grey.add||grey.update;
     const actual=changed?await count("reads",()=>OBR.scene.local.getItems()):local;
     if(!await viewerCurrent())return;
     const check=verifyNativeRender(actual,plans,expectedEmitters,appearance,state!);
     if(!check.ok){await clean(current);if(current()){publish("error");recovery.fail();}return;}
     publish(plans.length?"active":"noSources",check.sources,plans.filter(p=>p.band==="bright").length,plans.filter(p=>p.band==="dim").length,undefined,budget,atBudget,zonePlans.length,patches.length,directVisionCounts(directLights),{observers:observers.length,eligibleInDim:plans.length?dimCache?.length??0:dimPlans().length,emitters:emitters.length},zoned?MAX_LIT_PATCHES:MAX_CONTINUOUS_LIT_PATCHES,roomLights.blocked);recovery.reset();
     if(!frozen&&(directLights.some(p=>movingVisionTag(p.signature))||lightState.lights.some(l=>l.enabled&&l.intensity>0&&movingProjection(l.projection))&&ambient!=="bright"))beamTimer=setTimeout(()=>{beamTimer=undefined;queue.schedule();},MOVING_VISION_INTERVAL);
    }
   }catch(error){if(same()){try{await clean(same);}catch{/* bounded recovery */}if(current()){publish("error");recovery.fail();}}throw error;}
  }),error=>console.warn("[TGM player vision]",error),12);
  const recovery=createRenderRecovery(()=>{renderTelemetry.increment("vision","retries");queue.schedule(true);});
  const deadline=createRenderDeadline(()=>queue.schedule(true));
  const reset=()=>{trackedLights=emptyLights();stopBeamTimer();epoch++;resetVisuals=true;trackPositions=false;metaSeen=sharedSeen=motionSeen=localSeen=statusSeen="";deadline.clear();recovery.reset();publish("off");queue.invalidate();if(sceneAvailable)queue.schedule(true);};
  subscribeSceneReady(ready=>{sceneAvailable=ready;reset();});
  subscribePlayerChange(player=>{const next=player.id+"/"+player.role;if(next!==identity){identity=next;reset();}});
  subscribeSceneMetadata(meta=>{const next=JSON.stringify([meta[ARCHITECTURE_KEY],meta[PAUSE_KEY],meta[FOG_COMPAT_KEY],meta[VISION_AMBIENT_KEY],nativeFogAmbient(meta),isLightDaytime(meta),meta[ZONE_SCENE_KEY],meta[LIGHT_SCENE_KEY],meta[CONTEXT_ACTIVE_KEY],meta[CONTEXT_CONFIG_KEY],providerFingerprint(meta)]);if(next!==metaSeen){metaSeen=next;queue.schedule(true);}});
  subscribeSceneItems(items=>{
   const tokens=items.filter(isSupportedTacticalTokenItem);
   const next=JSON.stringify([providerItemFingerprint(items),tokens.map(i=>{const stat=readEmbeddedStatToken(i);return [i.id,i.visible,readTokenPlayerAssignment(i)?.playerId,i.metadata[visionProfileKey("PF2E")],i.metadata[visionProfileKey("DND5E")],i.metadata[visionProfileKey("GENERIC")],stat?.isHiddenFromPlayers,(stat?.conditions??[]).map(c=>[c.id,c.conditionId])];})]);
   const motion=trackPositions?JSON.stringify([tokens.map(i=>[i.id,i.position,i.rotation]),lightingItemSignature(items,trackedLights)]):lightingItemSignature(items,trackedLights);
   if(next!==sharedSeen){sharedSeen=next;motionSeen=motion;queue.schedule(true);}
   else if(motion!==motionSeen){motionSeen=motion;queue.schedule();}

  });
  subscribeSceneLocalItems(items=>{const next=JSON.stringify([providerItemFingerprint(items),nativeVisualFingerprint(items)]);if(next!==localSeen){localSeen=next;queue.schedule();}});
  subscribeSceneFog(()=>queue.schedule(true));
  subscribeSceneGrid(()=>queue.schedule(true));
  subscribeGameSystem(()=>queue.schedule(true));
  window.addEventListener("storage",e=>{if(e.key===null||e.key===STORAGE_KEYS.PREFERENCES)queue.schedule(true);});
  watchMotion(()=>{stopBeamTimer();queue.schedule(true);});
  reset();
 });
}
