import OBR,{buildShape,isShape,type Item} from "@owlbear-rodeo/sdk";
import {subscribeSceneMetadata,subscribeSceneReady,subscribeSceneItems,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {LIGHT_SCENE_KEY,parseLightRecord,emptyLights} from "./lightModel";
import {writeLights,isSupportedLightShape} from "./lightSceneService";
import {planLightSwitches,toggleLightSwitch} from "./lightSwitchModel";
import {LIGHT_CONTROL,LIGHT_CONTROL_BASE,LIGHT_CONTROL_POS,LIGHT_CONTROL_ON,lightControlOwned,controlMove,anchorSignature,controlCarrierKey,controlGestureKey,createControlSettle,controlRelativePosition} from "./lightNativeControlModel";
import {createRenderQueue} from "./environmentRenderQueue";
import {createNativeDeleteTracker} from "./nativeDeleteTracker";
import type {LightSource} from "./lightModel";
import {readPreferences} from "../../core/storage/preferences";
import {translate} from "../../i18n/translate";
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const behavior:NonNullable<Item["disableAttachmentBehavior"]>=["VISIBLE","SCALE","ROTATION","DELETE","LOCKED","COPY"];
export function createNativeLightControls(enabled:()=>boolean,notify:(key:string,variant?:"INFO"|"ERROR"|"SUCCESS")=>void){
 let epoch=0,sceneSeen="",itemSeen="",registered="",menus=Promise.resolve(),tracked=emptyLights(),consumed="",carrierSeen="",carrierMoved=false;
 const deletion=createNativeDeleteTracker<{item:Item;source:LightSource}>();
 const schedule=(work:()=>void,delay:number)=>{const timer=setTimeout(work,delay);return ()=>clearTimeout(timer);};
 const settle=createControlSettle(schedule,()=>queue.schedule());
 const carrierSettle=createControlSettle(schedule,()=>queue.schedule(),250);
 const scope=()=>{const e=epoch,room=OBR.room.id;return ()=>e===epoch&&room===OBR.room.id;};
 const queue=createRenderQueue(async valid=>{
  const guard=scope(),current=()=>guard()&&valid();
  if(!current()||!await OBR.scene.isReady()||await OBR.player.getRole()!=="GM"||!current())return;
  const [meta,items,dpi]=await Promise.all([OBR.scene.getMetadata(),OBR.scene.items.getItems(),OBR.scene.grid.getDpi()]);
  if(!current())return;
  const raw=meta[LIGHT_SCENE_KEY];let state=raw==null?emptyLights():parseLightRecord(raw);
  if(!state)return;
  tracked=state;
  const proxies=items.filter(lightControlOwned),gesture=controlGestureKey(proxies,items);
  if(!enabled())deletion.clear();
  else{
   const missing=deletion.missing(new Set(items.map(i=>i.id))).filter(({item,source})=>
    !proxies.some(p=>p.metadata[LIGHT_CONTROL]===source.id)&&
    (source.anchor.kind!=="token"||items.some(p=>p.id===item.attachedTo)));
   if(missing.length){
    const guard=()=>current()&&enabled();
    const saved=await writeLights(guard,old=>{
     const ids=new Set(missing.filter(({source})=>old.lights.some(l=>l.id===source.id&&same(l,source))).map(({source})=>source.id));
     return ids.size?{...old,lights:old.lights.filter(l=>!ids.has(l.id)),...(old.groups?{groups:old.groups.map(g=>({...g,members:g.members.filter(id=>!ids.has(id))}))}:{})}:null;
    });
    if(!guard())return;
    if(!saved){queue.schedule();return;}
    state=tracked=saved;notify("saved","SUCCESS");
   }
  }
  const carrierKey=controlCarrierKey(state,items);
  if(enabled()){settle.update(gesture);carrierSettle.update(carrierKey);}
  if(enabled()&&(settle.pending(gesture)||carrierSettle.pending(carrierKey)))return; // Preserve the actual handle during the native drag.
  if(enabled()&&settle.ready(gesture)&&gesture!==consumed){
   // Only accept drags from unchanged source anchors. Metadata writes are
   // serialized; a newer edit never gets replaced by a stale proxy.
   const moves=new Map<string,ReturnType<typeof controlMove>>();
   for(const proxy of proxies){if(carrierMoved&&proxy.attachedTo)continue;const next=controlMove(state,proxy,items);if(next&&!moves.has(next.id))moves.set(next.id,next);}
   if(moves.size){
    const dragCurrent=()=>current()&&enabled()&&settle.ready(gesture)&&carrierSettle.matches(carrierKey)&&!carrierSettle.pending(carrierKey);
    const applyMove=(old:NonNullable<typeof state>)=>{
     const fresh=new Map<string,NonNullable<ReturnType<typeof controlMove>>>();
     for(const proxy of proxies){if(!moves.has(String(proxy.metadata[LIGHT_CONTROL])))continue;const next=controlMove(old,proxy,items);if(next&&!fresh.has(next.id))fresh.set(next.id,next);}
     return fresh.size?{...old,lights:old.lights.map(l=>fresh.get(l.id)??l)}:null;
    };
    let saved:NonNullable<typeof state>|null=null,failed=false;
    try{saved=await writeLights(dragCurrent,applyMove);if(!saved&&dragCurrent())saved=await writeLights(dragCurrent,applyMove);}catch(error){failed=true;console.warn("[TGM light drag commit]",error);if(dragCurrent())notify(error instanceof Error&&error.message==="lightQuota"?"fxQuota":"nativeMoveFailed","ERROR");}
    if(!dragCurrent())return;
    consumed=gesture;
    if(saved){state=tracked=saved;}
    else{if(!failed)notify("nativeMoveFailed","ERROR");const fresh=await OBR.scene.getMetadata();if(!current())return;const latest=fresh[LIGHT_SCENE_KEY]==null?emptyLights():parseLightRecord(fresh[LIGHT_SCENE_KEY]);if(!latest)return;state=tracked=latest;}
   }
   consumed=gesture;
  }
  const sources=new Map(state.lights.map(l=>[l.id,l]));
  const plans=enabled()?planLightSwitches(state,items.filter(i=>isSupportedTacticalTokenItem(i)||isSupportedLightShape(i)),dpi).filter(p=>sources.get(p.id)?.anchor.kind!=="shape"):[];
  const parentFor=(id:string)=>{const a=sources.get(id)?.anchor;return a?.kind==="token"?items.find(i=>i.id===a.itemId):undefined;};
  const wanted=new Map(plans.map(p=>[p.id,p])),kept=new Set<string>(),remove:string[]=[],updates=new Map<string,typeof plans[number]>();
  for(const item of proxies){
   const id=String(item.metadata[LIGHT_CONTROL]),plan=wanted.get(id);
   if(!plan||kept.has(id)){if(!items.some(child=>child.attachedTo===item.id))remove.push(item.id);continue;}
   kept.add(id);
   const l=sources.get(id)!,parent=parentFor(id),baseline=controlRelativePosition(plan.position,parent);
   if(Math.hypot(item.position.x-plan.position.x,item.position.y-plan.position.y)>=.25||item.metadata[LIGHT_CONTROL_BASE]!==anchorSignature(l)||!same(item.metadata[LIGHT_CONTROL_POS],baseline)||item.metadata[LIGHT_CONTROL_ON]!==l.enabled||item.visible||item.locked||item.disableHit||item.name!==l.name||item.attachedTo!==parent?.id||parent&&!same(item.disableAttachmentBehavior?.slice().sort(),behavior.slice().sort())||!isShape(item)||item.width!==plan.radius*2||item.height!==plan.radius*2||item.scale.x!==1||item.scale.y!==1||item.rotation!==0)updates.set(item.id,plan);
  }
  // Arm only handles confirmed against the current canonical source.
  deletion.remember(proxies.flatMap(item=>{
   const id=String(item.metadata[LIGHT_CONTROL]),source=sources.get(id);
   return enabled()&&source&&wanted.has(id)&&!remove.includes(item.id)&&!updates.has(item.id)&&item.visible===false&&item.metadata[LIGHT_CONTROL_BASE]===anchorSignature(source)&&item.metadata[LIGHT_CONTROL_ON]===source.enabled?[[item.id,{item,source}] as const]:[];
  }));
  if(remove.length){deletion.forget(remove);await OBR.scene.items.deleteItems(remove);}
  if(!current()||enabled()&&(!settle.matches(gesture)||!carrierSettle.matches(carrierKey)||settle.pending(gesture)||carrierSettle.pending(carrierKey)))return;
  if(updates.size)await OBR.scene.items.updateItems([...updates.keys()],drafts=>{
   for(const i of drafts){const p=updates.get(i.id);if(!p||!isShape(i)||!lightControlOwned(i)||!current()||enabled()&&(!settle.matches(gesture)||!carrierSettle.matches(carrierKey)))continue;const snapshot=proxies.find(x=>x.id===i.id);if(!snapshot||!same(i.position,snapshot.position)||i.metadata[LIGHT_CONTROL_BASE]!==snapshot.metadata[LIGHT_CONTROL_BASE])continue;const l=sources.get(p.id)!;i.position=p.position;i.name=l.name;i.visible=false;i.locked=false;i.disableHit=false;i.width=p.radius*2;i.height=p.radius*2;i.scale={x:1,y:1};i.rotation=0;const parent=parentFor(p.id);if(parent){i.attachedTo=parent.id;i.disableAttachmentBehavior=behavior.slice();}else{delete i.attachedTo;delete i.disableAttachmentBehavior;}i.metadata[LIGHT_CONTROL_BASE]=anchorSignature(l);i.metadata[LIGHT_CONTROL_POS]=controlRelativePosition(p.position,parent);i.metadata[LIGHT_CONTROL_ON]=l.enabled;}
  });
  if(!current()||!enabled()||!settle.matches(gesture)||!carrierSettle.matches(carrierKey))return;
  const add=plans.filter(p=>!kept.has(p.id)).map(p=>{const parent=parentFor(p.id),builder=buildShape().shapeType("CIRCLE").width(p.radius*2).height(p.radius*2).position(p.position).name(sources.get(p.id)!.name).fillColor("#777777").fillOpacity(.15).strokeOpacity(0).layer("POINTER").visible(false).locked(false).disableHit(false).metadata({[LIGHT_CONTROL]:p.id,[LIGHT_CONTROL_BASE]:anchorSignature(sources.get(p.id)!),[LIGHT_CONTROL_POS]:controlRelativePosition(p.position,parent),[LIGHT_CONTROL_ON]:p.enabled});return (parent?builder.attachedTo(parent.id).disableAttachmentBehavior(behavior):builder).build();});
  if(add.length&&await OBR.player.getRole()==="GM"&&current()&&enabled())await OBR.scene.items.addItems(add);
  if(current()&&carrierSettle.matches(carrierKey))carrierMoved=false;
 },error=>{console.warn("[TGM native light control sync]",error);},150);
 const refreshMenus=()=>{
  menus=menus.catch(()=>undefined).then(async()=>{
   const wanted=enabled()?readPreferences().language:"off";if(wanted===registered)return;
   await OBR.contextMenu.remove(LIGHT_CONTROL+"/toggle").catch(()=>undefined);registered="";
   if(wanted==="off"){registered=wanted;return;}
   const icon=new URL("environment-light.svg",window.location.href).href,tr=(k:string)=>translate(readPreferences().language,"environment.lights."+k);
   await OBR.contextMenu.create({id:LIGHT_CONTROL+"/toggle",icons:[true,false].map(on=>({icon,label:tr(on?"switchOff":"switchOn"),filter:{roles:["GM" as const],min:1,max:1,every:[{key:"type",value:"SHAPE"},{key:"layer",value:"POINTER"},{key:"visible",value:false},{key:["metadata",LIGHT_CONTROL_ON],value:on}]}})),onClick:async context=>{
    const guard=scope(),current=()=>guard()&&enabled();
    try{
     if(context.items.length!==1||!current()||await OBR.player.getRole()!=="GM"||!current())return;
     const [item]=await OBR.scene.items.getItems([context.items[0].id]);if(!item||!lightControlOwned(item)||item.visible||!current())return;
     const id=String(item.metadata[LIGHT_CONTROL]),expected=item.metadata[LIGHT_CONTROL_ON];
     if(typeof expected!=="boolean")return;
     const saved=await writeLights(current,old=>toggleLightSwitch(old,id,expected));
     if(current())notify(saved?(expected?"switchOff":"switchOn"):"handleConflict",saved?"SUCCESS":"ERROR");
    }catch{if(current())notify("error","ERROR");}
   }});
   registered=wanted;
  }).catch(console.warn);
 };
 const refresh=(hard=false)=>{if(!enabled()){deletion.clear();settle.clear();carrierSettle.clear();consumed="";}queue.schedule(hard);refreshMenus();};
 subscribeSceneReady(()=>{deletion.clear();epoch++;sceneSeen=itemSeen=consumed=carrierSeen="";tracked=emptyLights();carrierMoved=false;settle.clear();carrierSettle.clear();queue.invalidate();refresh(true);});
 subscribeSceneMetadata(meta=>{const key=JSON.stringify(meta[LIGHT_SCENE_KEY]);if(key!==sceneSeen){sceneSeen=key;tracked=meta[LIGHT_SCENE_KEY]==null?emptyLights():parseLightRecord(meta[LIGHT_SCENE_KEY])??tracked;queue.schedule();}});
 subscribePlayerChange(player=>{if(player.role==="GM"&&enabled())deletion.select(player.selection??[]);else deletion.clear();});
 subscribeSceneItems(items=>{
  if(!enabled())return;
  const proxies=items.filter(lightControlOwned),gesture=controlGestureKey(proxies,items);settle.update(gesture);
  if(gesture==="[]")consumed="";
  const carrier=controlCarrierKey(tracked,items);
  if(carrier!==carrierSeen){carrierMoved=true;carrierSeen=carrier;carrierSettle.update(carrier);if(carrier==="[]")queue.schedule();}
  const key=JSON.stringify(proxies.map(i=>[i.id,controlRelativePosition(i.position,items.find(p=>p.id===i.attachedTo)),i.attachedTo,i.visible,i.locked,i.disableHit,i.metadata]));
  if(key!==itemSeen){itemSeen=key;if(!settle.pending(gesture)&&!carrierSettle.pending(carrier))queue.schedule();}
 });
 // Parent tool already refreshes on role/module changes; selection events
 // are not a reason to run the scene writer again.
 OBR.scene.grid.onChange(()=>refresh());
 refresh();return {refresh};
}
