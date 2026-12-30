import OBR,{buildShape,buildCurve,isLight,type Item} from "@owlbear-rodeo/sdk";
import {subscribeSceneMetadata,subscribeSceneReady,subscribeSceneItems,subscribeSceneLocalItems} from "../../core/obr/sdkEvents";
import {LIGHT_SCENE_KEY,parseLights,lightAnchorPosition} from "./lightModel";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {unitToPixels} from "../range/services/rangeUnits";
import {lightFxSettings,widestLightFx} from "./lightFxModel";
import {lightEditKey,lightHandles,editLightHandle,lightGuidePoints,nativeLightGuidePoints,searchSpotGuide,lightDragPoint,type LightEditSnapshot,type LightHandle} from "./lightHandleModel";
import {planLightSwitches,hitLightSwitch} from "./lightSwitchModel";
import {createLightPreviewWriter,readLightPreview,subscribeLightPreview} from "./lightPreview";
import {nativePlayerOwned,NATIVE_PLAYER_OWNER} from "./nativePlayerOwnership";
import {directVisionSourceId} from "./nativeLightVisionModel";
import {isSupportedLightShape,writeLights} from "./lightSceneService";
type Options={tool:string;valid:()=>boolean;scope:()=>()=>boolean;cleanupScope:()=>()=>boolean;notify:(key:string,variant?:"INFO"|"ERROR"|"SUCCESS")=>void};
export function createLightHandleTool(options:Options){
 const id=options.tool+"/edit",owner=id+"/handle";
 let active=false,epoch=0,registered=false,queue=Promise.resolve(),snapshot:LightEditSnapshot|null=null,formDraft=false,scale=1,signature="",lastCheck=0,seen="",dirty=false,queued=false;
 type Drag={preview:ReturnType<typeof createLightPreviewWriter>;snapshot:LightEditSnapshot;kind:LightHandle;start:{x:number;y:number};handle:{x:number;y:number};current:()=>boolean;done?:boolean;update?:(fn:(item:Item)=>void)=>void;stop?:()=>void};
 let drag:Drag|null=null;
 const enqueue=(work:()=>Promise<void>)=>{queue=queue.catch(()=>undefined).then(work).catch(e=>console.warn("[TGM light handles]",e));return queue;};
 const selected=()=>{try{return localStorage.getItem(lightEditKey(OBR.room.id))??"";}catch{return "";}};
 const clear=async(current:()=>boolean)=>{
  if(!current()||!await OBR.scene.isReady()||!current())return;
  const items=await OBR.scene.local.getItems(i=>i.metadata[owner]===true);if(current()&&items.length)await OBR.scene.local.deleteItems(items.map(i=>i.id));
 };
 const read=async(current:()=>boolean):Promise<LightEditSnapshot|null>=>{
  if(!current()||!await OBR.scene.isReady()||!current())return null;
  const target=selected(),meta=await OBR.scene.getMetadata();if(!current()||target!==selected())return null;
  const source=parseLights(meta[LIGHT_SCENE_KEY]).lights.find(l=>l.id===target);if(!source)return null;
  const [dpi,gridScale]=await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale()]);if(!current())return null;
  const grid={dpi,rawScale:gridScale.raw};
  if(source.anchor.kind==="fixed")return {source,position:{x:source.anchor.x,y:source.anchor.y},rotation:0,grid};
  if(source.anchor.kind==="shape")return null;
  const itemId=source.anchor.itemId,items=await OBR.scene.items.getItems([itemId]);if(!current())return null;
  const item=items.find(i=>i.id===itemId&&isSupportedTacticalTokenItem(i));const position=lightAnchorPosition(source.anchor,item);return item&&position?{source,position,rotation:item.rotation,grid}:null;
 };
 const shape=(point:{x:number;y:number},size:number,color:string,fill:number)=>buildShape().shapeType("CIRCLE").width(size).height(size).position(point).fillColor(color).fillOpacity(fill).strokeColor(color).strokeOpacity(.9).strokeWidth(2/scale).layer("CONTROL").locked(true).disableHit(true).metadata({[owner]:true}).build();
 const outline=(origin:{x:number;y:number},world:{x:number;y:number}[],color:string,opacity=.9)=>{
  const points=world.map(p=>({x:p.x-origin.x,y:p.y-origin.y}));
  return buildCurve().position(origin).points(points).closed(true).tension(0).fillOpacity(0).strokeColor(color).strokeOpacity(opacity).strokeWidth(2/scale).layer("CONTROL").locked(true).disableHit(true).metadata({[owner]:true}).build();
 };
 const guide=(s:LightEditSnapshot,radius:number,color:string)=>outline(s.position,lightGuidePoints(s,radius),color);
 const nativeSources=(items:Item[],target:string)=>items.filter(isLight).filter(i=>nativePlayerOwned(i)&&i.visible&&i.layer==="FOG"&&directVisionSourceId(String(i.metadata[NATIVE_PLAYER_OWNER]))===target).map(i=>({position:i.position,rotation:i.rotation,radius:i.attenuationRadius,angle:i.outerAngle}));
 const nativeKey=(items:Item[])=>JSON.stringify(nativeSources(items,selected()));
 let nativeSeen="";
 const refresh=()=>{
  if(!active)return;dirty=true;if(queued)return;queued=true;
  void enqueue(async()=>{
   try{
    dirty=false;const ticket=epoch,guard=options.scope(),current=()=>active&&epoch===ticket&&guard();
    if(!current()||drag)return;
    const [next,zoom,local]=await Promise.all([read(current),OBR.viewport.getScale(),OBR.scene.local.getItems().catch(()=>[] as Item[])]);if(!current()||drag)return;
    scale=Number.isFinite(zoom)&&zoom>0?Math.max(.01,zoom):1;snapshot=next;
    const preview=readLightPreview(OBR.room.id),draft=next&&preview&&JSON.stringify(preview.base)===JSON.stringify(next.source)&&JSON.stringify(preview.draft)!==JSON.stringify(next.source)?preview.draft:null;
    formDraft=!!draft;
    const display=next&&draft?{...next,source:draft,position:draft.anchor.kind==="fixed"?{x:draft.anchor.x,y:draft.anchor.y}:next.position}:next;
    const native=next?nativeSources(local,next.source.id):[];
    const sig=JSON.stringify([display,formDraft,native,Math.round(scale*100)]);if(signature===sig)return;
    signature="";await clear(current);if(!current()||drag)return;
    if(display){
     const handles=lightHandles(display),bright=unitToPixels(display.source.bright,display.source.unit,display.grid),outer=unitToPixels(display.source.outer,display.source.unit,display.grid);
     const items:Item[]=[];
     if(handles.length){
      if(outer)items.push(guide(display,outer,"#e8a24d"));
      if(bright)items.push(guide(display,bright,"#ffe4a8"));
      const fx=widestLightFx(display.source);if(outer&&fx)items.push(guide(display,outer*lightFxSettings(fx,display.source.color).radius/100,"#cda1ff"));
      const spot=searchSpotGuide(display);if(spot.length)items.push(outline(display.position,spot,"#f4a8e8"));
      for(const n of native){const points=nativeLightGuidePoints(n.position,n.rotation,n.angle,n.radius);if(points.length)items.push(outline(n.position,points,"#65e2ff",.75));}
      if(!formDraft)for(const h of handles)items.push(shape(h.point,12/scale,h.kind==="move"?"#ffffff":h.kind==="bright"?"#ffe4a8":h.kind==="outer"?"#e8a24d":h.kind==="fx"?"#cda1ff":h.kind==="spotReach"||h.kind==="spotRadius"?"#f4a8e8":h.kind==="angle"?"#87adff":(h.kind==="length"||h.kind==="lengthStart"||h.kind==="lengthEnd")?"#5eead4":"#3994d8",1));
     }
     if(items.length)await OBR.scene.local.addItems(items);
    }
    if(current())signature=sig;
   }finally{queued=false;if(dirty&&active)refresh();}
  });
 };
 const cancel=(discard=true)=>{const d=drag;drag=null;if(d){d.done=true;d.stop?.();if(discard)d.preview.clear();}};
 const stop=()=>{active=false;epoch++;cancel();snapshot=null;formDraft=false;signature="";dirty=false;const current=options.cleanupScope();void enqueue(()=>clear(current));};
 subscribeSceneMetadata(meta=>{const next=JSON.stringify(meta[LIGHT_SCENE_KEY]??null);if(next!==seen){seen=next;refresh();}});
 subscribeSceneItems(items=>{if(active&&snapshot?.source.anchor.kind==="token"){const anchor=snapshot.source.anchor;const item=items.find(i=>i.id===anchor.itemId);if(!item||JSON.stringify(lightAnchorPosition(anchor,item))!==JSON.stringify(snapshot.position)||item.rotation!==snapshot.rotation)refresh();}});
 subscribeSceneLocalItems(items=>{if(active&&!drag){const key=nativeKey(items);if(key!==nativeSeen){nativeSeen=key;refresh();}}});
 subscribeLightPreview(()=>{if(active&&!drag)refresh();});
 subscribeSceneReady(()=>{seen=nativeSeen="";stop();});
 OBR.scene.grid.onChange(()=>refresh());
 OBR.tool.onToolChange(tool=>{if(tool!==options.tool&&active)stop();});
 OBR.tool.onToolModeChange(mode=>{if(mode!==id&&active)stop();});
 window.addEventListener("storage",e=>{if(active&&(e.key===null||e.key===lightEditKey(OBR.room.id))){cancel();epoch++;snapshot=null;signature="";refresh();}});
 return {stop,async remove(){stop();if(registered){await OBR.tool.removeMode(id).catch(()=>undefined);registered=false;}},async register(icon:string,label:string){
  await OBR.tool.createMode({id,icons:[{icon,label,filter:{activeTools:[options.tool],roles:["GM"]}}],cursors:[{cursor:"pointer"}],
   onActivate(){active=true;epoch++;signature="";options.notify("handleHelp");refresh();},onDeactivate:stop,
   onToolClick(_,event){
    if(!active||!options.valid()||drag)return false;
    const ticket=epoch,guard=options.scope(),current=()=>active&&epoch===ticket&&guard(),point={...event.pointerPosition};
    void enqueue(async()=>{if(!current()||await OBR.player.getRole()!=="GM"||!current())return;
     const [meta,items,dpi]=await Promise.all([OBR.scene.getMetadata(),OBR.scene.items.getItems(),OBR.scene.grid.getDpi()]);if(!current())return;
     const scene=parseLights(meta[LIGHT_SCENE_KEY]);const hit=hitLightSwitch(planLightSwitches(scene,items.filter(i=>isSupportedTacticalTokenItem(i)||isSupportedLightShape(i)),dpi),point);
     if(!hit||scene.lights.find(l=>l.id===hit.id)?.anchor.kind==="shape")return;
     localStorage.setItem(lightEditKey(OBR.room.id),hit.id);cancel();epoch++;snapshot=null;signature="";refresh();
    });return false;
   },
   onToolMove(){if(active&&!drag&&Date.now()-lastCheck>500){lastCheck=Date.now();void OBR.viewport.getScale().then(v=>{if(active&&Math.abs(v-scale)/scale>.15)refresh();}).catch(()=>undefined);}},
   onToolDragStart(_,event){
    if(!active||!options.valid()||!snapshot||drag)return;
    if(formDraft){options.notify("mapDraftBlocked");return;}
    const p=event.pointerPosition,handles=lightHandles(snapshot).map(h=>({...h,d:Math.hypot(h.point.x-p.x,h.point.y-p.y)})).filter(h=>h.d<=14/scale).sort((a,b)=>a.d-b.d||(a.kind==="move"?-1:b.kind==="move"?1:0));
    const hit=handles[0];if(!hit)return;
    const ticket=epoch,guard=options.scope(),target=selected(),current=()=>active&&ticket===epoch&&target===selected()&&guard();
    const d:Drag={preview:createLightPreviewWriter(OBR.room.id),snapshot,kind:hit.kind,start:{...p},handle:{...hit.point},current};drag=d;
    void OBR.interaction.startItemInteraction(shape(hit.point,16/scale,"#3994d8",.7)).then(([update,stopInteraction])=>{if(d.done||drag!==d||!d.current()){stopInteraction();return;}d.update=update as typeof d.update;d.stop=stopInteraction;}).catch(console.warn);
   },
   onToolDragMove(_,event){const d=drag;if(d&&d.current()){const point=lightDragPoint(d.handle,d.start,event.pointerPosition),next=editLightHandle(d.snapshot,d.kind,point);if(next){const snap={...d.snapshot,source:next,position:next.anchor.kind==="fixed"?{x:next.anchor.x,y:next.anchor.y}:d.snapshot.position};const mark=lightHandles(snap).find(h=>h.kind===d.kind)?.point??point;d.update?.(item=>{item.position=mark;});d.preview.update(d.snapshot.source,next);}}},
   onToolDragEnd(_,event){
    const d=drag;cancel(false);if(!d)return;if(!d.current()){d.preview.clear();return;}
    const next=editLightHandle(d.snapshot,d.kind,lightDragPoint(d.handle,d.start,event.pointerPosition));
    if(!next){d.preview.clear();options.notify("error","ERROR");refresh();return;}
    d.preview.update(d.snapshot.source,next);
    void enqueue(async()=>{try{
     const fresh=await read(d.current);if(!fresh||JSON.stringify(fresh)!==JSON.stringify(d.snapshot)){if(d.current())options.notify("handleConflict","ERROR");return;}
     const saved=await writeLights(d.current,old=>old.lights.some(l=>l.id===next.id&&JSON.stringify(l)===JSON.stringify(d.snapshot.source))?{...old,lights:old.lights.map(l=>l.id===next.id?next:l)}:null);
     if(d.current())options.notify(saved?"saved":"handleConflict",saved?"SUCCESS":"ERROR");
    }catch{if(d.current())options.notify("error","ERROR");}finally{d.preview.clear();signature="";refresh();}});
   },
   onToolDragCancel(){cancel();refresh();},onKeyDown(_,e){if(e.key==="Escape"){cancel();refresh();}}
  });registered=true;
 }};
}
