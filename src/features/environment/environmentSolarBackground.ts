import {planWallUniforms} from "./lightWallUniforms";
import {nativePlayerLightOwned} from "./nativePlayerOwnership";
import {LOCAL_SOLAR_COMPOSITOR,readSolarCompositor,mapOverlayDepth} from "./solarCompositorModel";
import {planBoundedSolar,validSolarBounds,type SolarBounds,type BoundedSolarPlan} from "./boundedSolarModel";
import {LOCAL_FOG_RENDER_ISOLATION,localFogViewportAllowed,nativeFogConfigured,nativeMapLightingConfigured} from "./nativeFogRenderIsolation";
import {LOCAL_LIGHT_ADAPTIVE,readAdaptiveLightBudget,createAdaptiveLightBudget} from "./lightAdaptiveBudget";
import {createLightSwitchTransitions,applyLightSwitchLevels} from "./lightSwitchTransitionModel";
import {adaptLightDetail,zoomDetailBand,type ZoomDetailBand} from "./lightZoomDetailModel";
import {LOCAL_LIGHT_FX_SAFE_MODE,readLightFxSafeMode,withoutLightFx,renderLightWithFallback,type LightFxFallback} from "./lightRenderRecovery";
import {LIGHT_RENDER_STATUS,lightRenderStatus,solarVisualStatus,hasLightEmissionPass,lightRenderMetrics,type LightRenderStatus} from "./lightRenderStatus";
import {solarRenderFingerprint} from "./solarRenderVerification";
import {readLightPreview,subscribeLightPreview,clearRoomLightPreview} from "./lightPreview";
import {isLightDaytime,scheduledLights,lightOperatingState} from "./lightDayPolicy";
import {applyLightPreview} from "./lightPreviewModel";
import {createRenderDeadline} from "./environmentRenderQueue";
import {visionLightingPolicy} from "./visionLightingPolicy";
import {emptyZones} from "./zoneModel";
import {hasHeatWeather,planHeatWeather} from "./heatWeatherModel";
import {renderTelemetry} from "./renderTelemetry";
import {isPaused} from "./environmentSafetyModel";
import {movingBeamVisualKey,syncMovingBeamVisual} from "./nativeMovingLightVision";
import {reducedMotion,watchMotion,cleanupRender,watchRenderRefresh} from "./environmentLocalSafety";
import OBR,{isEffect,isImage,type Item,type Metadata} from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribePlayerChange,subscribeSceneMetadata,subscribeSceneReady,subscribeSceneItems,subscribeSceneLocalItems,subscribeSceneFog,subscribeSceneGrid} from "../../core/obr/sdkEvents";
import {subscribeCalendarProjectUpdates} from "../calendar/vendor/storage/projectSync";
import {SOLAR_SCENE_KEY,parseSolar,deriveSolar,blendSolar,solarSyncKey,type SolarGrade} from "./solarModel";
import {lightWeatherAir} from "./lightWeatherAir";
import {activeLightEffects,budgetLightFrame} from "./lightFxModel";
import {LOCAL_WEATHER_KEY,WEATHER_SCENE_KEY,qualityOf} from "./weatherSceneModel";
import {writeSolar} from "./solarSceneService";
import {LIGHT_SCENE_KEY,emptyLights,parseLights,type LightScene} from "./lightModel";
import {resolveSceneLights,lightingItemSignature} from "./lightSceneService";
import {FOG_COMPAT_KEY,parseFogCompatibility,protectFog} from "./fogCompatibilityModel";
import {readFogItems,readFogFilled,fogIndicators,localFogSignature} from "./fogCompatibilityService";
import {createContextExpiry} from "./contextAmbienceService";
import {createRenderQueue,createRenderRecovery,createSnapshotMemo,createCarrierRenderGate} from "./environmentRenderQueue";
import {zoneColorKey,colorZones} from "./zoneColorGrade";
import {activeColorGrade,blendColorGrade,colorTransitionMs,type ColorGrade} from "./colorGradeModel";
import {renderEnvironment,gradeKey,solarZoneKey} from "./environmentRenderInputs";
import {ZONE_SCENE_KEY} from "./zoneModel";
import {CONTEXT_CONFIG_KEY,CONTEXT_ACTIVE_KEY} from "./contextAmbienceModel";
let initialized=false;
export function setupEnvironmentSolarBackground(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  let clearRendererCache:(()=>void)|undefined;
  let beamSeen="",beamItems:Item[]=[];
  let mapSeen="",mapMemo:{scope:string;key:string;bounds:SolarBounds|null}|undefined;
  const mapsOf=(items:Item[])=>items.filter(isImage).filter(i=>i.layer==="MAP"&&i.visible===true);
  const mapKey=(items:Item[])=>JSON.stringify(mapsOf(items).map(i=>[i.id,i.position,i.rotation,i.scale,i.image.width,i.image.height,i.grid,i.zIndex]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
  let automaticFxFallback=false;
  const adaptiveBudget=createAdaptiveLightBudget();
  const resetAdaptive=()=>adaptiveBudget.reset(qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY)),readAdaptiveLightBudget());
  let solarFingerprint:string|undefined,solarWriting=false;
  const clearSolarWatch=()=>{solarFingerprint=undefined;};
  let zoomBand:ZoomDetailBand=4,zoomWanted=false,zoomPending=false,zoomRevision=0;
  let zoomTimer:ReturnType<typeof setTimeout>|undefined;
  const stopZoom=()=>{zoomWanted=false;zoomRevision++;if(zoomTimer!==undefined)clearTimeout(zoomTimer);zoomTimer=undefined;zoomBand=4;};
  const armZoom=()=>{if(!zoomWanted||zoomPending||zoomTimer!==undefined)return;zoomTimer=setTimeout(()=>{zoomTimer=undefined;void sampleZoom();},500);};
  const sampleZoom=async()=>{
   if(!zoomWanted||zoomPending)return;zoomPending=true;const ticket=zoomRevision;
   try{const scale=await OBR.viewport.getScale();if(ticket!==zoomRevision||!zoomWanted)return;const next=zoomDetailBand(scale,zoomBand);if(next!==zoomBand){zoomBand=next;queue.schedule();}}
   catch{if(ticket===zoomRevision&&zoomWanted&&zoomBand!==4){zoomBand=4;queue.schedule();}}
   finally{zoomPending=false;armZoom();}
  };
  const switches=createLightSwitchTransitions();let hadPreview=false;
  let switchTimer:ReturnType<typeof setTimeout>|undefined;
  const stopSwitchTimer=()=>{if(switchTimer!==undefined)clearTimeout(switchTimer);switchTimer=undefined;};
  const resetSwitches=()=>{stopSwitchTimer();switches.clear();hadPreview=false;};
  let epoch=0,seen="",renderSeen="",rawRenderSeen="",itemSeen="",localSeen="",sharedFogSeen="",signature="",frame:SolarGrade|null=null,frameScope="";
  let visualSeen="";const publishVisual=(value:LightRenderStatus)=>{const s=JSON.stringify(value);if(s===visualSeen)return;visualSeen=s;try{localStorage.setItem(LIGHT_RENDER_STATUS,s);}catch{/* diagnostic only */}};
  let colorFrame:ColorGrade|null=null;
  let lightState:LightScene=emptyLights();
  const lightMemo=createSnapshotMemo<ReturnType<typeof resolveSceneLights>>();
  let sceneMeta:Metadata|null=null,shared:Item[]|null=null,local:Item[]|null=null,filled:boolean|null=null,grid:{dpi:number;raw:string}|null=null;
  let syncRequest=0,syncTimer:ReturnType<typeof setTimeout>|undefined,syncQueue=Promise.resolve();
  const policy=(paused=false)=>{const s=readPreferences().moduleStates;return visionLightingPolicy(s[MODULE_IDS.ENVIRONMENT]===true,s[MODULE_IDS.VISION]===true,qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY)),paused);};
  const requested=()=>policy().requested;
  let wasRequested=JSON.stringify(policy()),qualitySeen=qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY));
  const queue=createRenderQueue(async(valid,pending,wait)=>{
   stopSwitchTimer();
   renderTelemetry.increment("solar","runs");
   const scene=epoch,room=OBR.room.id,scope=JSON.stringify([scene,room]),current=()=>valid()&&scene===epoch&&room===OBR.room.id;
   try{
   if(!current()||!await OBR.scene.isReady()||!current())return;
   // Event payloads are authoritative snapshots within this scene. The
   // fallback read never overwrites a newer event received during the await.
   const metadata=sceneMeta??await OBR.scene.getMetadata();if(!current())return;
   if(sceneMeta===null)sceneMeta=metadata;
   expiry.update(sceneMeta);
   const inputs=renderEnvironment(sceneMeta),active=policy(isPaused(sceneMeta)||!localFogViewportAllowed(sceneMeta,"solar"));
   const grade=active.environment?inputs.grade:null,zones=active.environment?inputs.zones:emptyZones(),colorGrade=active.environment?inputs.colorGrade:undefined,weatherFrame=active.environment?inputs.frame:[];
   const savedLights=parseLights(sceneMeta[LIGHT_SCENE_KEY]),candidate=readLightPreview(room);
   const preview=candidate&&await OBR.player.getRole()==="GM"?candidate:null;if(!current())return;
   previewDeadline.update(preview?.expires??null);
   const draftLights=applyLightPreview(savedLights,preview),daytime=isLightDaytime(sceneMeta);
   const configured=scheduledLights(draftLights,daytime);
   const standby=draftLights.lights.filter(l=>lightOperatingState(l,daytime)==="standby").length;
   const lightCount=configured.lights.filter(l=>l.enabled&&l.intensity>0).length;
   const animate=!reducedMotion(),quality=qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY));
   const adaptive=readAdaptiveLightBudget(),lightQuality=adaptiveBudget.configure(quality,adaptive);
   const switching=switches.update(active.vision?draftLights:emptyLights(),daytime,performance.now(),active.vision&&animate&&!preview&&!hadPreview);
   hadPreview=!!preview;
   lightState=active.vision?switching.scene:emptyLights();
   const wantsZoom=active.vision&&animate&&!readLightFxSafeMode()&&!automaticFxFallback&&lightState.lights.some(l=>l.enabled&&l.intensity>0&&activeLightEffects(l).length>0);
   if(wantsZoom&&!zoomWanted){zoomWanted=true;void sampleZoom();}else if(!wantsZoom&&zoomWanted)stopZoom();
   let fxFallback:LightFxFallback|undefined=readLightFxSafeMode()?"manual":automaticFxFallback?"automatic":undefined;
   const heatWanted=animate&&quality!=="off"&&hasHeatWeather(weatherFrame,zones);
   const wanted=active.requested&&(heatWanted||colorZones(zones).length>0||activeColorGrade(colorGrade,false)!==null||colorFrame!==null||grade!==null||lightState.lights.some(l=>l.enabled&&l.intensity>0)||zones.zones.some(z=>z.enabled&&z.light!=="inherit"));
   let protectedMode=false,enabled=false,bounded:BoundedSolarPlan|null|undefined,lights:ReturnType<typeof resolveSceneLights>["sources"]=[],wallLimited=0;
   if(wanted){
    const [items,walls,fog]=await Promise.all([shared??OBR.scene.items.getItems().catch(()=>null),local??readFogItems(),filled??readFogFilled()]);
    if(!current())return;
    if(shared===null)shared=items;if(local===null){local=walls;beamItems=walls??[];}if(filled===null)filled=fog;
    const signals=fogIndicators(shared??[],shared===null?null:local,filled);
    protectedMode=nativeFogConfigured(sceneMeta)||protectFog(parseFogCompatibility(sceneMeta[FOG_COMPAT_KEY]),signals);
    enabled=signals.known;
    if(!enabled){stopZoom();resetSwitches();}
    if(frameScope&&frameScope!==JSON.stringify([scope,protectedMode,active.environment,active.vision])){
     resetSwitches();const baseline=switches.update(active.vision?draftLights:emptyLights(),daytime,performance.now(),false);
     switching.levels=baseline.levels;switching.transitioning=0;lightState=baseline.scene;
    }
    if(enabled&&lightState.lights.some(l=>l.enabled&&l.intensity>0)){
     if(!grid){const [dpi,scale]=await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);if(!current())return;grid??={dpi,raw:scale.raw};}
     const currentGrid=grid,currentShared=shared,currentLocal=local;
     // Key by the relevant geometry, not entire SDK array identities. Unrelated
     // token changes and native LIGHT updates cannot invalidate wall resolution.
     // Include scope, unknown snapshots, all wall transforms and carrier shapes.
     const clipKey=JSON.stringify(inputs.zones.zones.filter(z=>lightState.lights.some(l=>l.zoneId===z.id)).map(z=>[z.id,z.enabled,z.shape,z.operations??[],z.feather]));
     const resolved=lightMemo.get([scope,JSON.stringify(lightState.lights),currentShared===null?null:lightingItemSignature(currentShared,lightState),currentLocal===null?null:lightingItemSignature(currentLocal,lightState),currentGrid.dpi,currentGrid.raw,clipKey,animate,lightQuality],()=>{const result=resolveSceneLights(lightState,currentShared??[],currentGrid.dpi,currentGrid.raw,currentLocal,inputs.zones,true);return {...result,sources:budgetLightFrame(result.sources.map(l=>animate?l:{...l,animation:"steady" as const,motionFrozen:true}),lightQuality,animate)};});
     lights=resolved.sources;wallLimited=resolved.wallLimited??0;
     // A rotating shaft changes only its direction uniform, not the walls or FX budget.
     if(beamItems.length&&lights.some(l=>l.vision&&(l.projection==="rotatingBeam"||l.projection==="searchBeam"))){const savedById=new Map(lightState.lights.map(l=>[l.id,l]));lights=lights.map(l=>syncMovingBeamVisual(l,savedById.get(l.id),beamItems));}
     lights=lights.map(l=>lightWeatherAir(l,active.environment?inputs.weather:null,inputs.zones));
     if(fxFallback)lights=withoutLightFx(lights);
     lights=adaptLightDetail(lights,zoomBand);
     lights=applyLightSwitchLevels(lights,switching.levels);
     // A single paced local timer; ordinary render events coalesce with it.
     if(switching.transitioning>0)switchTimer=setTimeout(()=>{switchTimer=undefined;queue.schedule();},80);
    }
   }
   const nativeFog=nativeFogConfigured(sceneMeta),nativeMap=nativeMapLightingConfigured(sceneMeta);
   const boundedLighting=nativeFog||nativeMap&&!zones.zones.some(z=>z.enabled&&z.light!=="inherit");
   if(enabled&&boundedLighting){
    const items=shared??[],key=mapKey(items);
    if(mapMemo?.scope!==scope||mapMemo.key!==key){
     const ids=mapsOf(items).map(i=>i.id);
     const bounds=ids.length?await OBR.scene.items.getItemBounds(ids).catch(()=>null):null;
     if(!current())return;
     mapMemo={scope,key,bounds:validSolarBounds(bounds)?{min:bounds.min,max:bounds.max}:null};
    }
    bounded=planBoundedSolar(mapMemo.bounds,lights);
   }
   if(!enabled||!lightState.lights.some(l=>l.enabled&&l.intensity>0))lightMemo.clear();
   if(enabled&&!protectedMode&&heatWanted&&!grid){
    const [dpi,scale]=await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);if(!current())return;grid??={dpi,raw:scale.raw};
   }
   const heat=enabled?planHeatWeather(weatherFrame,zones,quality,grid?.dpi??150,!animate,protectedMode):null;
   const target=enabled?grade:null;
   const targetColor=enabled?activeColorGrade(colorGrade,protectedMode):null;
   const compositor=boundedLighting&&!nativeFog?"advanced":readSolarCompositor(),mapDepth=bounded?mapOverlayDepth(mapsOf(shared??[]).map(i=>i.zIndex)):1;
   // The safe shader has no particle/extinction kernels. Keep saved recipes intact.
   if(bounded&&(compositor==="map"||compositor==="ambient"))lights=withoutLightFx(lights);
   if(bounded&&["map","ambient","particles","advanced"].includes(compositor))lights=planWallUniforms(lights);
   const next=JSON.stringify([scope,enabled,protectedMode,bounded??null,compositor,mapDepth,lightCount,standby,wallLimited,fxFallback??null,zoomBand,adaptive,lightQuality,enabled?[gradeKey(target),targetColor,solarZoneKey(zones),zoneColorKey(zones,protectedMode),lights,heat?.key??null,heat?.uniforms??null]:null]);
   if(wanted&&!enabled)recovery.fail();
   if(next===signature){renderTelemetry.increment("solar","skipped");if(!wanted||enabled)recovery.reset();return;}
   const {reconcileSolar,clearSolarRenderCache}=await import("./solarRenderer");if(!current())return;
   clearRendererCache=clearSolarRenderCache;
   signature="";
   let observed:Item[]=[],updateTime=0,updateSamples=0;
   const renderFrame=async(g:SolarGrade|null,c:ColorGrade|null)=>{
    solarWriting=true;
    const started=performance.now();
    try{
    const result=await renderLightWithFallback(lights,current,async frameLights=>{const actual=await reconcileSolar(g,zones,frameLights,enabled,current,protectedMode,c??undefined,heat,bounded,compositor,mapDepth);if(actual&&current()){observed=actual;solarFingerprint=solarRenderFingerprint(actual);}});
    if(current()&&result.fallback){stopZoom();lights=result.lights;automaticFxFallback=true;fxFallback="automatic";renderTelemetry.increment("solar","retries");console.warn("[TGM solar render] FX fallback enabled after SDK error");}
    }finally{solarWriting=false;updateTime+=Math.max(0,performance.now()-started);updateSamples++;}
   };
   const modeScope=JSON.stringify([scope,protectedMode,active.environment,active.vision]);
   // Switching fog mode must never interpolate using the old post-process.
   const sameScope=frameScope===modeScope;
   // Native moving shafts emit frequent local item events. Apply the latest
   // calendar grade in a single reconciliation rather than repeatedly
   // interrupting a multi-step fade before it reaches the target.
   const solarFade=animate&&enabled&&!bounded&&sameScope&&!!target&&!!frame&&gradeKey(frame)!==gradeKey(target);
   const colorDuration=colorTransitionMs(colorFrame,targetColor);
   const colorFade=animate&&enabled&&!protectedMode&&sameScope&&colorDuration>0&&JSON.stringify(colorFrame)!==JSON.stringify(targetColor);
   if(solarFade||colorFade){
    const start=frame,fromColor=colorFrame,duration=Math.max(solarFade?1200:0,colorFade?colorDuration:0),steps=Math.min(10,Math.max(1,Math.ceil(duration/200)));
    for(let i=1;i<=steps;i++){
     if(!current())return;
     const elapsed=duration*i/steps;
     const intermediate=solarFade&&start&&target?blendSolar(start,target,Math.min(1,elapsed/1200)):target;
     const intermediateColor=colorFade?blendColorGrade(fromColor,targetColor,Math.min(1,elapsed/colorDuration)):targetColor;
     await renderFrame(intermediate,intermediateColor);
     if(!current())return;frame=intermediate;colorFrame=intermediateColor;frameScope=modeScope;
     if(pending())return;
     if(i<steps)await wait(duration/steps);
     if(!current()||pending())return;
    }
   }else{
    await renderFrame(target,targetColor);
    if(!current())return;frame=target;colorFrame=targetColor;frameScope=modeScope;
   }
   if(current()){
    const operating=configured.lights.filter(l=>l.enabled&&l.intensity>0),operatingIds=new Set(operating.map(l=>l.id)),resolvedOn=lights.filter(l=>operatingIds.has(l.id));
    const adaptRequested=enabled&&active.vision&&animate&&!fxFallback&&(!bounded||compositor==="advanced"||compositor==="particles")&&adaptive&&operating.some(l=>activeLightEffects(l).length>0);
    // Average only completed SDK reconciliation calls, not transition waits.
    const adjusted=adaptRequested&&updateSamples>0&&adaptiveBudget.observe(updateTime/updateSamples,performance.now());
    const lightPresent=hasLightEmissionPass(observed.filter(isEffect));
    const diagnostic={...lightRenderStatus(room,lightCount,resolvedOn.length,enabled&&active.vision&&bounded!==null,lightPresent,false,standby),wallLimited,fxRequested:operating.reduce((n,l)=>n+activeLightEffects(l).length,0),fxResolved:lightPresent&&(!bounded||compositor==="advanced"||compositor==="particles")?resolvedOn.reduce((n,l)=>n+activeLightEffects(l).length,0):0,...(fxFallback?{fxFallback}:{}),...(zoomWanted?{zoomBand}:{}),...(adaptRequested?{requestedQuality:quality,effectiveQuality:lightQuality,updateMs:adaptiveBudget.measurement()}:{})};
    publishVisual({...diagnostic,metrics:lightRenderMetrics(observed.filter(isEffect)),solar:solarVisualStatus(compositor,grade,enabled&&active.environment&&bounded!==null,!!bounded?.map,observed.filter(isEffect))});
    if(diagnostic.state==="error"){signature="";recovery.fail();return;}
    signature=next;if(!wanted||enabled)recovery.reset();if(adjusted)queue.schedule();
   }
   }catch(error){if(current()){clearRendererCache?.();clearSolarWatch();stopZoom();resetSwitches();const count=lightState.lights.filter(l=>l.enabled&&l.intensity>0).length;publishVisual(lightRenderStatus(room,count,0,false,false,true));signature="";frame=null;colorFrame=null;frameScope="";await cleanupRender("localSolar",current);if(current())recovery.fail();}throw error;}
  },error=>{renderTelemetry.increment("solar","errors");signature="";sceneMeta=null;shared=null;local=null;filled=null;grid=null;console.warn("[TGM solar render]",error);},12);
  // Coalesce only host-driven token movement. Direct lamp edits and changes
  // to actual occluders still render immediately. Keep the last complete
  // graphical frame during a continuous drag, then resolve the latest one.
  const carrierRender=createCarrierRenderGate(hard=>{if(requested()){if(hard)resetSwitches();queue.schedule(hard);}},150);
  const recovery=createRenderRecovery(()=>{lightMemo.clear();renderTelemetry.increment("solar","retries");sceneMeta=null;shared=null;local=null;filled=null;grid=null;signature="";queue.schedule();});
  watchRenderRefresh(()=>{clearRendererCache?.();mapMemo=undefined;resetAdaptive();clearSolarWatch();stopZoom();resetSwitches();automaticFxFallback=false;lightMemo.clear();renderTelemetry.increment("solar","refreshes");recovery.reset();sceneMeta=null;shared=null;local=null;filled=null;grid=null;signature="";frame=null;colorFrame=null;frameScope="";queue.schedule(true);});
  const render=()=>queue.schedule();
  const sync=()=>{
   const ticket=++syncRequest;if(syncTimer!==undefined)clearTimeout(syncTimer);
   syncTimer=setTimeout(()=>{syncQueue=syncQueue.catch(()=>undefined).then(async()=>{
    const scene=epoch,room=OBR.room.id;
    const current=()=>{const p=readPreferences().moduleStates;return scene===epoch&&room===OBR.room.id&&ticket===syncRequest&&p[MODULE_IDS.ENVIRONMENT]===true&&p[MODULE_IDS.CALENDAR]===true;};
    if(!current()||!await OBR.scene.isReady()||!current())return;
    const [role,self]=await Promise.all([OBR.player.getRole(),OBR.player.getId()]);
    if(!current()||role!=="GM")return;
    const meta=await OBR.scene.getMetadata();if(!current())return;
    const state=parseSolar(meta[SOLAR_SCENE_KEY]);if(state.mode!=="auto"||state.owner!==self)return;
    const {readCalendarClimate}=await import("./calendarBridge");if(!current())return;
    const preview=await readCalendarClimate(readPreferences().language);if(!preview||!current())return;
    const climate=preview.climate;
    // Keep options from the latest scene config, not the earlier read.
    await writeSolar(current,old=>{
     if(old.mode!=="auto"||old.owner!==self)return null;
     const grade=deriveSolar(old,climate),minute=climate.hour*60+climate.minute;return old.minute===minute&&JSON.stringify(old.grade)===JSON.stringify(grade)?null:{...old,minute,grade};
    });
   }).catch(error=>console.warn("[TGM solar sync]",error));},450);
  };

  const expiry=createContextExpiry(render),previewDeadline=createRenderDeadline(render);
  subscribeLightPreview(()=>queue.schedule());
  subscribeSceneReady(()=>{carrierRender.reset();clearRendererCache?.();mapMemo=undefined;mapSeen="";resetAdaptive();clearSolarWatch();stopZoom();resetSwitches();automaticFxFallback=false;previewDeadline.clear();clearRoomLightPreview(OBR.room.id);visualSeen="";publishVisual({room:OBR.room.id,state:"off",requested:0,resolved:0,skipped:0});recovery.reset();queue.invalidate();expiry.clear();lightMemo.clear();epoch++;beamSeen="";beamItems=[];seen="";renderSeen="";rawRenderSeen="";itemSeen="";localSeen="";sharedFogSeen="";lightState=emptyLights();signature="";frame=null;colorFrame=null;frameScope="";sceneMeta=null;shared=null;local=null;filled=null;grid=null;render();sync();});
  let fogMode:string|undefined;
  subscribeSceneMetadata(meta=>{
   sceneMeta=meta;expiry.update(meta);
   const solar=parseSolar(meta[SOLAR_SCENE_KEY]),raw=solarSyncKey(solar);if(raw!==seen){seen=raw;sync();}
   const f=parseFogCompatibility(meta[FOG_COMPAT_KEY]),mode=JSON.stringify([f,isPaused(meta),nativeFogConfigured(meta),nativeMapLightingConfigured(meta)]),hard=mode!==fogMode;fogMode=mode;if(hard){resetSwitches();local=null;localSeen="";}
   const rawRender=JSON.stringify([mode,meta[SOLAR_SCENE_KEY]??null,meta[LIGHT_SCENE_KEY]??null,meta[WEATHER_SCENE_KEY]??null,meta[ZONE_SCENE_KEY]??null,meta[CONTEXT_CONFIG_KEY]??null,meta[CONTEXT_ACTIVE_KEY]??null,isLightDaytime(meta)]);
   if(rawRender===rawRenderSeen)return;rawRenderSeen=rawRender;
   lightState=parseLights(meta[LIGHT_SCENE_KEY]);
   const inputs=renderEnvironment(meta);
   const next=JSON.stringify([inputs.solarKey,lightState.lights.some(l=>activeLightEffects(l).some(f=>f.followWeather))?inputs.lightAirKey:null,isLightDaytime(meta),lightState,mode,lightState.lights.some(l=>l.zoneId)?inputs.zones.zones.filter(z=>lightState.lights.some(l=>l.zoneId===z.id)).map(z=>[z.id,z.enabled,z.shape,z.operations??[],z.feather]):null]);
   if(next!==renderSeen){renderSeen=next;if(requested())queue.schedule(hard);}
  });
  subscribeSceneItems(items=>{
   shared=items;const f=localFogSignature(items),next=lightingItemSignature(items,lightState),maps=mapKey(items);
   const mapChanged=maps!==mapSeen;mapSeen=maps;if(mapChanged)mapMemo=undefined;
   const hard=f!==sharedFogSeen||mapChanged,changed=hard||next!==itemSeen;sharedFogSeen=f;itemSeen=next;
   if(changed)carrierRender.observe(next,lightingItemSignature(items,lightState,true),hard);
  });
  subscribeSceneLocalItems(items=>{
   if(!solarWriting&&solarFingerprint!==undefined&&solarRenderFingerprint(items)!==solarFingerprint){signature="";queue.schedule();}
   // Native observer/auxiliary light churn does not change graphical wall
   // geometry. In native mode the configured fog policy already protects it.
   const next=localFogSignature(sceneMeta&&nativeFogConfigured(sceneMeta)?items.filter(i=>!nativePlayerLightOwned(i)):items),beam=movingBeamVisualKey(items);
   if(next!==localSeen||beam!==beamSeen){const geometryChanged=next!==localSeen;localSeen=next;beamSeen=beam;beamItems=items.filter(i=>i.type==="LIGHT");if(geometryChanged||local===null)local=items.filter(i=>i.type==="WALL"||i.type==="LIGHT"||i.layer==="FOG");if(requested())queue.schedule(geometryChanged);}
  });
  subscribeSceneFog(()=>{filled=null;if(requested())queue.schedule(true);});
  subscribeSceneGrid(()=>{resetSwitches();grid=null;if(requested())queue.schedule(true);});
  let role:string|undefined;
  subscribePlayerChange(player=>{if(player.role!==role){carrierRender.reset();mapMemo=undefined;mapSeen="";clearRendererCache?.();resetAdaptive();clearSolarWatch();stopZoom();resetSwitches();lightMemo.clear();role=player.role;frameScope="";colorFrame=null;signature="";shared=null;local=null;beamSeen="";beamItems=[];filled=null;grid=null;queue.schedule(true);sync();}});
  subscribeCalendarProjectUpdates(message=>{if(message.storageKey==="tgm-calendar.project."+OBR.room.id)sync();});
  window.addEventListener("storage",event=>{if(event.key===LOCAL_SOLAR_COMPOSITOR||event.key===LOCAL_FOG_RENDER_ISOLATION||event.key===null){resetAdaptive();stopZoom();resetSwitches();signature="";frameScope="";recovery.reset();queue.schedule(true);}if(event.key===LOCAL_LIGHT_ADAPTIVE||event.key===null){resetAdaptive();signature="";queue.schedule();}if(event.key===LOCAL_LIGHT_FX_SAFE_MODE||event.key===null){resetSwitches();automaticFxFallback=false;signature="";recovery.reset();queue.schedule(true);}if(event.key===null||event.key===STORAGE_KEYS.PREFERENCES||event.key===LOCAL_WEATHER_KEY){const next=JSON.stringify(policy()),q=qualityOf(localStorage.getItem(LOCAL_WEATHER_KEY));if(next!==wasRequested||q!==qualitySeen){resetAdaptive();stopZoom();resetSwitches();wasRequested=next;qualitySeen=q;recovery.reset();queue.schedule(true);}sync();}});
  watchMotion(()=>{resetAdaptive();stopZoom();resetSwitches();queue.schedule(true);});render();sync();
 });
}
