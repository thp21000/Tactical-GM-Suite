import OBR,{buildShape,buildCurve,type Item} from "@owlbear-rodeo/sdk";
import {readZoneTool} from "./zoneToolSettings";
import {ZONE_SCENE_KEY,parseZones,replaceZoneOperation,type ZoneScene,type ZonePoint} from "./zoneModel";
import {editablePolygons,hitPolygon,midpoints,insertZoneVertex,moveZoneVertex,removeZoneVertex,validatePolygon,type PolygonRef} from "./zoneVertexModel";
import {writeZones} from "./zoneSceneService";
import {subscribeSceneMetadata,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {zoneToolKey} from "./zoneToolSettings";
type Options={tool:string;valid:()=>boolean;scope:()=>()=>boolean;cleanupScope:()=>()=>boolean;notify:(key:string,variant?:"INFO"|"ERROR"|"SUCCESS")=>void;record:(before:ZoneScene,after:ZoneScene)=>void;travel:(direction:"undo"|"redo")=>void};
const MODE_SUFFIX="/vertices",OWNER_SUFFIX="/vertexHandle";
export function createZoneVertexController(options:Options){
 const modeId=options.tool+MODE_SUFFIX,owner=options.tool+OWNER_SUFFIX;
 let active=false,epoch=0,polygons:PolygonRef[]=[],scale=1,signature="",lastZoom=0,lastDragEnd=0,seen="",queue=Promise.resolve(),registered=false;
 type Drag={polygon:PolygonRef;index:number;base:number[];points:number[];current:()=>boolean;done?:boolean;update?:(fn:(item:Item)=>void)=>void;stop?:()=>void};
 let drag:Drag|undefined;
 const enqueue=(work:()=>Promise<void>)=>{queue=queue.catch(()=>undefined).then(work).catch(error=>console.warn("[TGM zone vertices]",error));return queue;};
 const clear=async(current:()=>boolean)=>{
  if(!current()||!await OBR.scene.isReady()||!current())return;
  const items=await OBR.scene.local.getItems(i=>i.metadata[owner]===true);if(current()&&items.length)await OBR.scene.local.deleteItems(items.map(i=>i.id));
 };
 const refresh=()=>{
  const ticket=epoch,sceneCurrent=options.scope(),current=()=>ticket===epoch&&active&&options.valid()&&sceneCurrent();
  return enqueue(async()=>{
   if(!current()||drag||!await OBR.scene.isReady()||!current())return;
   const room=OBR.room.id,settings=readZoneTool(room);
   const [meta,zoom]=await Promise.all([OBR.scene.getMetadata(),OBR.viewport.getScale()]);
   if(!current()||drag||readZoneTool(room).target!==settings.target)return;
   scale=Number.isFinite(zoom)&&zoom>0?Math.max(.01,zoom):1;
   polygons=editablePolygons(parseZones(meta[ZONE_SCENE_KEY]).zones.find(z=>z.id===settings.target));
   const next=JSON.stringify([polygons.map(p=>[p.operation,p.points]),Math.round(scale*100),settings.target]);
   if(next===signature)return;
   signature="";await clear(current);if(!current()||drag)return;
   const handles:Item[]=polygons.flatMap(p=>{
    const pointList=Array.from({length:p.points.length/2},(_,i)=>({x:p.points[i*2],y:p.points[i*2+1]}));
    return [...midpoints(p.points).map(point=>({point,mid:true})),...pointList.map(point=>({point,mid:false}))].map(({point,mid})=>buildShape().shapeType("CIRCLE").width((mid?7:11)/scale).height((mid?7:11)/scale).position(point).fillColor(mid?"#3994d8":"#ffffff").fillOpacity(mid?.65:1).strokeColor("#3994d8").strokeOpacity(1).strokeWidth(2/scale).layer("CONTROL").locked(true).disableHit(true).metadata({[owner]:true}).build());
   });
   if(handles.length)await OBR.scene.local.addItems(handles);
   if(current())signature=next;
  });
 };
 const cancel=()=>{const d=drag;drag=undefined;if(d){d.done=true;d.stop?.();}};
 const stop=()=>{active=false;epoch++;cancel();polygons=[];signature="";const current=options.cleanupScope();void enqueue(()=>clear(current));};
 const save=(polygon:PolygonRef,points:number[],current:()=>boolean)=>{
  const shape=validatePolygon(points);if(!shape){options.notify("vertexInvalid","ERROR");void refresh();return;}
  void enqueue(async()=>{
   try{
    if(!current())return;let before:ZoneScene|undefined;
    const next=await writeZones(current,old=>{
     const z=old.zones.find(z=>z.id===polygon.zone.id);
     if(!z||JSON.stringify(z)!==JSON.stringify(polygon.zone))return null;
     before=old;return replaceZoneOperation(old,z.id,polygon.operation,shape);
    });
    if(current()&&next&&before){options.record(before,next);options.notify("updated","SUCCESS");}
    else if(current())options.notify("conflict","ERROR");
   }catch{if(current())options.notify("failed","ERROR");}
   finally{signature="";void refresh();}
  });
 };
 const editScope=()=>{const life=epoch,current=options.scope();return ()=>active&&life===epoch&&options.valid()&&current();};
 const start=(point:ZonePoint)=>{
  if(!active||!options.valid()||drag)return;
  const hit=hitPolygon(polygons,point,10/scale);if(!hit)return;
  const points=hit.kind==="edge"?insertZoneVertex(hit.polygon.points,hit.index,hit.point):hit.polygon.points;
  if(!points){options.notify("vertexLimit","ERROR");return;}
  const d:Drag={polygon:hit.polygon,index:hit.index+(hit.kind==="edge"?1:0),base:points,points,current:editScope()};drag=d;
  const preview=buildCurve().position({x:0,y:0}).points(Array.from({length:points.length/2},(_,i)=>({x:points[i*2],y:points[i*2+1]}))).closed(true).tension(0).fillOpacity(0).strokeColor("#3994d8").strokeWidth(2.5/scale).strokeOpacity(1).layer("CONTROL").locked(true).disableHit(true).build();
  void OBR.interaction.startItemInteraction(preview).then(([update,stopInteraction])=>{
   if(d.done||drag!==d||!d.current()){stopInteraction();return;}
   d.update=update as Drag["update"];d.stop=stopInteraction;
   d.update?.(item=>{(item as Item&{points:ZonePoint[]}).points=Array.from({length:d.points.length/2},(_,i)=>({x:d.points[i*2],y:d.points[i*2+1]}));});
  }).catch(error=>console.warn("[TGM vertex preview]",error));
 };
 const move=(point:ZonePoint)=>{
  const d=drag;if(!d||!d.current())return;const p=moveZoneVertex(d.base,d.index,point);if(!p)return;d.points=p;
  d.update?.(item=>{(item as Item&{points:ZonePoint[]}).points=Array.from({length:p.length/2},(_,i)=>({x:p[i*2],y:p[i*2+1]}));});
 };
 const end=(point?:ZonePoint)=>{
  const d=drag;if(!d)return;cancel();
  if(point&&d.current()){lastDragEnd=Date.now();const points=moveZoneVertex(d.base,d.index,point);if(points)save(d.polygon,points,d.current);}
  else void refresh();
 };
 // Subscriptions are created only once, not each tool registration/language change.
 subscribeSceneMetadata(meta=>{const next=JSON.stringify(meta[ZONE_SCENE_KEY]??null);if(next!==seen){seen=next;if(active)void refresh();}});
 subscribeSceneReady(()=>{seen="";stop();});
 window.addEventListener("storage",e=>{if(active&&(e.key===null||e.key===zoneToolKey(OBR.room.id))){cancel();epoch++;polygons=[];signature="";void refresh();}});
 OBR.tool.onToolChange(id=>{if(id!==options.tool&&active)stop();});
 OBR.tool.onToolModeChange(next=>{if(next!==modeId&&active)stop();});
 return {stop,async remove(){stop();if(registered){await OBR.tool.removeMode(modeId).catch(()=>undefined);registered=false;}},async register(icon:string,label:string){
  await OBR.tool.createMode({id:modeId,icons:[{icon,label,filter:{activeTools:[options.tool],roles:["GM"]}}],cursors:[{cursor:"pointer"}],
   onActivate(){active=true;epoch++;signature="";options.notify("vertexHelp");void refresh();},
   onDeactivate:stop,
   onToolMove(){if(active&&!drag&&Date.now()-lastZoom>400){lastZoom=Date.now();void OBR.viewport.getScale().then(s=>{if(active&&Number.isFinite(s)&&Math.abs(s-scale)/scale>.15)void refresh();}).catch(()=>undefined);}},
   onToolDragStart(_,event){start(event.pointerPosition);},onToolDragMove(_,event){move(event.pointerPosition);},onToolDragEnd(_,event){end(event.pointerPosition);},onToolDragCancel(){end();},
   onToolClick(_,event){
    if(!active||!options.valid()||drag||Date.now()-lastDragEnd<180)return false;
    const hit=hitPolygon(polygons,event.pointerPosition,10/scale);if(!hit)return false;
    const points=hit.kind==="edge"&&!event.altKey?insertZoneVertex(hit.polygon.points,hit.index,hit.point):hit.kind==="vertex"&&event.altKey?removeZoneVertex(hit.polygon.points,hit.index):null;
    if(points)save(hit.polygon,points,editScope());else if(event.altKey||hit.kind==="edge")options.notify("vertexLimit","ERROR");
    return false;
   },
   onKeyDown(_,event){if(event.repeat)return;const key=event.key.toLowerCase();if(key==="escape")end();else if(!drag&&(event.ctrlKey||event.metaKey)&&(key==="z"||key==="y"))options.travel(key==="y"||event.shiftKey?"redo":"undo");}
  });registered=true;
 }};
}
