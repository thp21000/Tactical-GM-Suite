import OBR,{buildShape,buildCurve,type Item} from "@owlbear-rodeo/sdk";
import {readZoneTool,zoneToolKey} from "./zoneToolSettings";
import {parseZones,ZONE_SCENE_KEY,type EnvironmentZone,type ZoneScene,type ZonePoint} from "./zoneModel";
import {editableFluidFeatures,fluidHandles,hitFluidHandle,dragFluidFeature,editMapFluidFeature,FLUID_MAP_COLORS,type FluidHandle} from "./fluidMapToolModel";
import {fluidPolygonOffsets} from "./fluidPolygonModel";
import type {FluidFeature} from "./fluidFeatureModel";
import {writeZones} from "./zoneSceneService";
import {subscribeSceneMetadata} from "../../core/obr/sdkEvents";
type Options={tool:string;valid:()=>boolean;scope:()=>()=>boolean;cleanupScope:()=>()=>boolean;notify:(key:string,variant?:"INFO"|"ERROR"|"SUCCESS")=>void;record:(before:ZoneScene,after:ZoneScene)=>void;travel:(direction:"undo"|"redo")=>void;enqueue:(work:()=>Promise<void>)=>void};
export function createFluidHandleController(options:Options){
 const id=options.tool+"/fluid-edit",owner=id+"/handle";
 let active=false,registered=false,epoch=0,zone:EnvironmentZone|undefined,selected:number|null=null,scale=1,signature="",seen="",lastDragEnd=0,lastZoom=0,refreshTicket=0,queue=Promise.resolve(),saving=false;
 type Drag={zone:EnvironmentZone;hit:FluidHandle;start:ZonePoint;latest:FluidFeature;current:()=>boolean;update?:(fn:(item:Item)=>void)=>void;stop?:()=>void};
 let drag:Drag|undefined;
 const enqueue=(work:()=>Promise<void>)=>{queue=queue.catch(()=>undefined).then(work).catch(error=>console.warn("[TGM fluid handles]",error));};
 const clear=async(current:()=>boolean)=>{
  if(!current()||!await OBR.scene.isReady()||!current())return;
  const items=await OBR.scene.local.getItems(i=>(i.type==="SHAPE"||i.type==="CURVE")&&i.metadata[owner]===true);
  if(current()&&items.length)await OBR.scene.local.deleteItems(items.map(i=>i.id));
 };
 const cancel=()=>{const d=drag;drag=undefined;d?.stop?.();};
 const stop=()=>{active=false;epoch++;refreshTicket++;cancel();zone=undefined;selected=null;signature="";const current=options.cleanupScope();enqueue(()=>clear(current));};
 const featureBuilder=(f:FluidFeature)=>f.polygon?buildCurve().position({x:f.x,y:f.y}).points(fluidPolygonOffsets(f.polygon,f.r)).closed(true).tension(0):buildShape().shapeType("CIRCLE").position({x:f.x,y:f.y}).width(f.r*2).height(f.r*2);
 const refresh=()=>{
  const ticket=++refreshTicket,life=epoch,scope=options.scope(),current=()=>ticket===refreshTicket&&life===epoch&&active&&options.valid()&&scope();
  enqueue(async()=>{
   if(!current()||drag||saving||!await OBR.scene.isReady()||!current())return;
   const target=readZoneTool(OBR.room.id).target;
   const [meta,zoom]=await Promise.all([OBR.scene.getMetadata(),OBR.viewport.getScale()]);
   if(!current()||drag||saving||readZoneTool(OBR.room.id).target!==target)return;
   const next=parseZones(meta[ZONE_SCENE_KEY]).zones.find(z=>z.id===target);
   if(JSON.stringify(next)!==JSON.stringify(zone))selected=null;
   zone=next;scale=Number.isFinite(zoom)&&zoom>0?Math.max(.01,zoom):1;
   const features=editableFluidFeatures(zone);
   const key=JSON.stringify([target,features,selected,Math.round(scale*100)]);
   if(key===signature)return;
   signature="";await clear(current);if(!current()||drag||saving)return;
   const items:Item[]=[];
   for(const [index,f] of features.entries()){
    const color=FLUID_MAP_COLORS[f.kind],chosen=index===selected;
    items.push(featureBuilder(f).fillOpacity(0).strokeColor(color).strokeOpacity(chosen?1:.7).strokeWidth((chosen?3:2)/scale).layer("CONTROL").locked(true).disableHit(true).metadata({[owner]:true}).build());
   }
   for(const h of fluidHandles(zone)){
    const color=FLUID_MAP_COLORS[features[h.index].kind],size=(h.kind==="move"?12:10)/scale;
    items.push(buildShape().shapeType(h.kind==="move"?"CIRCLE":"RECTANGLE").position(h.point).width(size).height(size).fillColor(h.kind==="move"?"#ffffff":color).fillOpacity(1).strokeColor(color).strokeOpacity(1).strokeWidth(2/scale).layer("CONTROL").locked(true).disableHit(true).metadata({[owner]:true}).build());
   }
   if(items.length)await OBR.scene.local.addItems(items);
   if(current())signature=key;
  });
 };
 const scopeFor=(expected:EnvironmentZone)=>{
  const life=epoch,scope=options.scope();
  return ()=>active&&life===epoch&&scope()&&options.valid()&&readZoneTool(OBR.room.id).target===expected.id;
 };
 const save=(expected:EnvironmentZone,index:number,replacement:FluidFeature|null,current:()=>boolean)=>{
  if(saving||!current())return;saving=true;
  options.enqueue(async()=>{try{
   if(!current())return;let before:ZoneScene|undefined;
   const next=await writeZones(current,old=>{before=old;return editMapFluidFeature(old,expected,index,replacement);});
   if(current()&&next&&before){options.record(before,next);options.notify("updated","SUCCESS");selected=null;}
   else if(current())options.notify("fluidInvalid","ERROR");
  }catch{if(current())options.notify("failed","ERROR");}
  finally{saving=false;signature="";refresh();}});
 };
 const start=(point:ZonePoint)=>{
  if(!active||!options.valid()||!zone||saving||drag||readZoneTool(OBR.room.id).target!==zone.id)return;
  const hit=hitFluidHandle(zone,point,10/scale);if(!hit)return;
  selected=hit.index;const f=editableFluidFeatures(zone)[hit.index],current=scopeFor(zone),d:Drag={zone,hit,start:point,latest:f,current};drag=d;
  const color=FLUID_MAP_COLORS[f.kind];
  void OBR.interaction.startItemInteraction(featureBuilder(f).fillColor(color).fillOpacity(.22).strokeColor(color).strokeOpacity(1).strokeWidth(3/scale).layer("CONTROL").locked(true).disableHit(true).build()).then(([update,stopInteraction])=>{
   if(drag!==d||!d.current()){stopInteraction();return;}
   d.update=update as Drag["update"];d.stop=stopInteraction;show(d);
  }).catch(error=>console.warn("[TGM fluid edit preview]",error));
 };
 const show=(d:Drag)=>d.update?.(item=>{const f=d.latest,s=item as Item&{width:number;height:number;points:ZonePoint[]};s.position={x:f.x,y:f.y};if(f.polygon)s.points=fluidPolygonOffsets(f.polygon,f.r);else s.width=s.height=f.r*2;});
 const move=(point:ZonePoint)=>{const d=drag;if(!d||!d.current())return;const next=dragFluidFeature(d.zone,d.hit.index,d.hit.kind,d.start,point);if(next){d.latest=next;show(d);}};
 const end=(point?:ZonePoint)=>{
  const d=drag;if(!d)return;cancel();
  if(point&&d.current()){lastDragEnd=Date.now();const next=dragFluidFeature(d.zone,d.hit.index,d.hit.kind,d.start,point);if(next)save(d.zone,d.hit.index,next,d.current);else{options.notify("fluidInvalid","ERROR");refresh();}}
  else refresh();
 };
 subscribeSceneMetadata(meta=>{const next=JSON.stringify(meta[ZONE_SCENE_KEY]??null);if(next!==seen){seen=next;if(active)refresh();}});
 window.addEventListener("storage",e=>{if(active&&(e.key===null||e.key===zoneToolKey(OBR.room.id))){epoch++;cancel();zone=undefined;selected=null;signature="";refresh();}});
 OBR.tool.onToolChange(tool=>{if(tool!==options.tool&&active)stop();});
 OBR.tool.onToolModeChange(next=>{if(next!==id&&active)stop();});
 return {stop,async remove(){stop();if(registered){await OBR.tool.removeMode(id).catch(()=>undefined);registered=false;}},async register(icon:string,label:string){
  await OBR.tool.createMode({id,icons:[{icon,label,filter:{activeTools:[options.tool],roles:["GM"]}}],cursors:[{cursor:"pointer"}],
   onActivate(){active=true;epoch++;signature="";options.notify("fluidEditHelp");refresh();},onDeactivate:stop,
   onToolMove(){if(active&&!drag&&!saving&&Date.now()-lastZoom>400){lastZoom=Date.now();void OBR.viewport.getScale().then(s=>{if(active&&Number.isFinite(s)&&Math.abs(s-scale)/scale>.15)refresh();}).catch(()=>undefined);}},
   onToolDragStart(_,event){start(event.pointerPosition);},onToolDragMove(_,event){move(event.pointerPosition);},onToolDragEnd(_,event){end(event.pointerPosition);},onToolDragCancel(){end();},
   onToolClick(_,event){
    if(!active||!options.valid()||saving||drag||!zone||readZoneTool(OBR.room.id).target!==zone.id||Date.now()-lastDragEnd<180)return false;
    selected=hitFluidHandle(zone,event.pointerPosition,10/scale)?.index??null;refresh();return false;
   },
   onKeyDown(_,event){
    if(event.repeat||!active||!options.valid())return;const key=event.key.toLowerCase();
    if(key==="escape"){cancel();selected=null;refresh();return;}
    if(drag||saving)return;
    if((event.ctrlKey||event.metaKey)&&(key==="z"||key==="y")){options.travel(key==="y"||event.shiftKey?"redo":"undo");return;}
    if((key==="delete"||key==="backspace")&&zone&&selected!==null)save(zone,selected,null,scopeFor(zone));
   }
  });registered=true;
 }};
}
