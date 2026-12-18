import OBR,{buildShape,buildCurve,type Item} from "@owlbear-rodeo/sdk";
import {readZoneTool,zoneToolKey} from "./zoneToolSettings";
import {parseZones,ZONE_SCENE_KEY,type EnvironmentZone,type ZoneScene,type ZonePoint} from "./zoneModel";
import {editableFlow,flowHandles,moveFlowVertex,insertFlowVertex,removeFlowVertex,adjustFlowSpeed,adjustFlowWidth,editMapFlow,editableBranches,editMapBranch,reconnectBranchEndpoint,moveBranchVertex,disconnectBranchEndpoint} from "./flowMapToolModel";
import {reverseFlow,flowSegments,type FlowPath} from "./fluidFlowModel";
import {widthGuideBase,widthGuide,widthHandles,hitWidthEditorHandle,dragFlowWidth,type NetworkEditorHandle,type WidthHandle} from "./flowWidthEditorModel";
import {writeZones} from "./zoneSceneService";
import {subscribeSceneMetadata} from "../../core/obr/sdkEvents";
type Options={tool:string;branchMode?:boolean;valid:()=>boolean;scope:()=>()=>boolean;cleanupScope:()=>()=>boolean;notify:(key:string,variant?:"INFO"|"ERROR"|"SUCCESS")=>void;record:(before:ZoneScene,after:ZoneScene)=>void;travel:(direction:"undo"|"redo")=>void;enqueue:(work:()=>Promise<void>)=>void};
const points=(path:FlowPath)=>Array.from({length:path.p.length/2},(_,i)=>({x:path.p[2*i],y:path.p[2*i+1]}));
export function createFlowHandleController(options:Options){
 const id=options.tool+(options.branchMode?"/branch-edit":"/flow-edit"),owner=id+"/handle";
 const pathsOf=(zone:EnvironmentZone|undefined):FlowPath[]=>options.branchMode?editableBranches(zone):editableFlow(zone)?[editableFlow(zone)!]:[];
 let active=false,registered=false,epoch=0,zone:EnvironmentZone|undefined,selected:NetworkEditorHandle|null=null,scale=1,signature="",seen="",lastDragEnd=0,lastZoom=0,refreshTicket=0,queue=Promise.resolve(),saving=false;
 type Drag={zone:EnvironmentZone;path:FlowPath;pathIndex:number;index:number;width?:WidthHandle;base:number;start:ZonePoint;origin:ZonePoint;latest:FlowPath;current:()=>boolean;update?:(fn:(item:Item)=>void)=>void;stop?:()=>void};
 let drag:Drag|undefined;
 const enqueue=(work:()=>Promise<void>)=>{queue=queue.catch(()=>undefined).then(work).catch(error=>console.warn("[TGM flow handles]",error));};
 const clear=async(current:()=>boolean)=>{
  if(!current()||!await OBR.scene.isReady()||!current())return;
  const items=await OBR.scene.local.getItems(i=>(i.type==="SHAPE"||i.type==="CURVE")&&i.layer==="CONTROL"&&i.metadata[owner]===true);
  if(current()&&items.length)await OBR.scene.local.deleteItems(items.map(i=>i.id));
 };
 const cancel=()=>{const d=drag;drag=undefined;d?.stop?.();};
 const stop=()=>{active=false;epoch++;refreshTicket++;cancel();zone=undefined;selected=null;signature="";const current=options.cleanupScope();enqueue(()=>clear(current));};
 const line=(path:FlowPath,color:string,width:number)=>buildCurve().position({x:0,y:0}).points(points(path)).closed(false).tension(0).fillOpacity(0).strokeColor(color).strokeOpacity(1).strokeWidth(width).layer("CONTROL").locked(true).disableHit(true);
 const ribbon=(path:FlowPath,base:number,color:string,width:number)=>buildCurve().position({x:0,y:0}).points(widthGuide(path,base).outline).closed(true).tension(0).fillColor(color).fillOpacity(.09).strokeColor(color).strokeOpacity(.65).strokeWidth(width).layer("CONTROL").locked(true).disableHit(true);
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
   const paths=pathsOf(zone),key=JSON.stringify([target,paths,options.branchMode?zone?.fx?.flow:undefined,selected,Math.round(scale*100)]);
   if(key===signature)return;
   signature="";await clear(current);if(!current()||drag||saving)return;
   const items:Item[]=[];
   const trunk=options.branchMode?editableFlow(zone):undefined;
   if(trunk)items.push(line(trunk,"#32d5ae",2/scale).metadata({[owner]:true}).build());
   for(const [pathIndex,path] of paths.entries()){
    const tint=options.branchMode?(pathIndex===0?"#f8cb70":"#e6a5ff"):"#32d5ae";
    const base=widthGuideBase(scale);
    items.push(ribbon(path,base,tint,1.5/scale).metadata({[owner]:true}).build());
    items.push(line(path,tint,3/scale).metadata({[owner]:true}).build());
    for(const h of widthHandles(path,base)){
     const chosen=selected?.kind==="width"&&selected.pathIndex===pathIndex&&selected.index===h.index&&selected.side===h.side;
     const center={x:path.p[2*h.index],y:path.p[2*h.index+1]};
     items.push(buildCurve().position(center).points([{x:0,y:0},{x:h.point.x-center.x,y:h.point.y-center.y}]).closed(false).tension(0).fillOpacity(0).strokeColor(tint).strokeOpacity(.65).strokeWidth(1/scale).layer("CONTROL").locked(true).disableHit(true).metadata({[owner]:true}).build());
     const size=9/scale;
     items.push(buildShape().shapeType("RECTANGLE").position(h.point).width(size).height(size).rotation(45).fillColor(chosen?"#ffffff":"#263c4b").fillOpacity(1).strokeColor(chosen?"#ffffff":tint).strokeOpacity(1).strokeWidth(2/scale).layer("CONTROL").locked(true).disableHit(true).metadata({[owner]:true}).build());
    }
    for(const s of flowSegments(path)){
     const ux=(s.b.x-s.a.x)/s.length,uy=(s.b.y-s.a.y)/s.length,len=Math.min(10/scale,s.length*.18),tip={x:s.a.x+(s.b.x-s.a.x)*.75,y:s.a.y+(s.b.y-s.a.y)*.75};
     if(len>0)items.push(buildCurve().position(tip).points([{x:-ux*len-uy*len*.5,y:-uy*len+ux*len*.5},{x:0,y:0},{x:-ux*len+uy*len*.5,y:-uy*len-ux*len*.5}]).closed(false).tension(0).fillOpacity(0).strokeColor(tint).strokeOpacity(1).strokeWidth(2/scale).layer("CONTROL").locked(true).disableHit(true).metadata({[owner]:true}).build());
    }
    for(const h of flowHandles(path)){
     const chosen=selected?.pathIndex===pathIndex&&selected.kind===h.kind&&selected.index===h.index,vertex=h.kind==="vertex",size=(vertex?12:9)/scale;
     const linked=vertex&&path.junction&&(path.junction.end==="start"?h.index===0:h.index===path.p.length/2-1);
     const color=chosen?"#f5ae45":linked?"#5eead4":vertex?h.index===0?tint:h.index===path.p.length/2-1?"#f5ae45":"#ffffff":tint;
     items.push(buildShape().shapeType(vertex?"CIRCLE":"RECTANGLE").position(h.point).width(size).height(size).fillColor(color).fillOpacity(1).strokeColor(chosen||linked?"#ffffff":"#164e55").strokeOpacity(1).strokeWidth((chosen?3:2)/scale).layer("CONTROL").locked(true).disableHit(true).metadata({[owner]:true}).build());
    }
   }
   if(items.length)await OBR.scene.local.addItems(items);
   if(current())signature=key;
  });
 };
 const scopeFor=(expected:EnvironmentZone)=>{
  const life=epoch,scope=options.scope();
  return ()=>active&&life===epoch&&scope()&&options.valid()&&readZoneTool(OBR.room.id).target===expected.id;
 };
 const save=(expected:EnvironmentZone,path:FlowPath|null,pathIndex:number,current:()=>boolean,reverse=false)=>{
  if(saving||!current())return;saving=true;
  options.enqueue(async()=>{try{
   if(!current())return;let before:ZoneScene|undefined;
   const next=await writeZones(current,old=>{before=old;return options.branchMode?editMapBranch(old,expected,pathIndex,path):path?editMapFlow(old,expected,path,reverse):null;});
   if(current()&&next&&before){options.record(before,next);options.notify("updated","SUCCESS");selected=null;}
   else if(current())options.notify("flowInvalid","ERROR");
  }catch{if(current())options.notify("failed","ERROR");}
  finally{saving=false;signature="";refresh();}});
 };
 const show=(d:Drag)=>d.update?.(item=>{(item as Item&{points:ZonePoint[]}).points=d.width?widthGuide(d.latest,d.base).outline:points(d.latest);});
 const start=(point:ZonePoint)=>{
  if(!active||!options.valid()||!zone||saving||drag||readZoneTool(OBR.room.id).target!==zone.id)return;
  const paths=pathsOf(zone),base=widthGuideBase(scale),hit=hitWidthEditorHandle(paths,point,10/scale,base);if(!hit||hit.kind==="segment")return;
  const path=paths[hit.pathIndex];
  selected=hit;const d:Drag={zone,path,pathIndex:hit.pathIndex,index:hit.index,width:hit.kind==="width"?hit:undefined,base,start:point,origin:hit.point,latest:path,current:scopeFor(zone)};drag=d;
  const preview=d.width?ribbon(path,base,"#ffffff",2/scale):line(path,"#ffffff",4/scale);
  void OBR.interaction.startItemInteraction(preview.build()).then(([update,stopInteraction])=>{
   if(drag!==d||!d.current()){stopInteraction();return;}
   d.update=update as Drag["update"];d.stop=stopInteraction;show(d);
  }).catch(error=>console.warn("[TGM flow edit preview]",error));
 };
 const dragged=(d:Drag,p:ZonePoint)=>d.width?dragFlowWidth(d.path,d.width,d.base,d.start,p):(options.branchMode?moveBranchVertex:moveFlowVertex)(d.zone,d.path,d.index,{x:d.origin.x+p.x-d.start.x,y:d.origin.y+p.y-d.start.y});
 const move=(point:ZonePoint)=>{const d=drag;if(!d||!d.current())return;const next=dragged(d,point);if(next){d.latest=next;show(d);}};
 const end=(point?:ZonePoint)=>{
  const d=drag;if(!d)return;cancel();
  if(point&&d.current()){lastDragEnd=Date.now();const next=dragged(d,point);if(next)save(d.zone,next,d.pathIndex,d.current);else{options.notify("flowInvalid","ERROR");refresh();}}
  else refresh();
 };
 subscribeSceneMetadata(meta=>{const next=JSON.stringify(meta[ZONE_SCENE_KEY]??null);if(next!==seen){seen=next;if(active)refresh();}});
 window.addEventListener("storage",e=>{if(active&&(e.key===null||e.key===zoneToolKey(OBR.room.id))){epoch++;cancel();zone=undefined;selected=null;signature="";refresh();}});
 OBR.tool.onToolChange(tool=>{if(tool!==options.tool&&active)stop();});
 OBR.tool.onToolModeChange(next=>{if(next!==id&&active)stop();});
 return {stop,async remove(){stop();if(registered){await OBR.tool.removeMode(id).catch(()=>undefined);registered=false;}},async register(icon:string,label:string){
  await OBR.tool.createMode({id,icons:[{icon,label,filter:{activeTools:[options.tool],roles:["GM"]}}],cursors:[{cursor:"pointer"}],
   onActivate(){active=true;epoch++;signature="";options.notify(options.branchMode?"branchEditHelp":"flowEditHelp");refresh();},onDeactivate:stop,
   onToolMove(){if(active&&!drag&&!saving&&Date.now()-lastZoom>400){lastZoom=Date.now();void OBR.viewport.getScale().then(s=>{if(active&&Number.isFinite(s)&&Math.abs(s-scale)/scale>.15)refresh();}).catch(()=>undefined);}},
   onToolDragStart(_,event){start(event.pointerPosition);},onToolDragMove(_,event){move(event.pointerPosition);},onToolDragEnd(_,event){end(event.pointerPosition);},onToolDragCancel(){end();},
   onToolClick(_,event){
    if(!active||!options.valid()||saving||drag||!zone||readZoneTool(OBR.room.id).target!==zone.id||Date.now()-lastDragEnd<180)return false;
    selected=hitWidthEditorHandle(pathsOf(zone),event.pointerPosition,10/scale,widthGuideBase(scale));refresh();return false;
   },
   onKeyDown(_,event){
    if(event.repeat||!active||!options.valid())return;const key=event.key.toLowerCase();
    if(key==="escape"){cancel();selected=null;refresh();return;}
    if(drag||saving)return;
    if((event.ctrlKey||event.metaKey)&&(key==="z"||key==="y")){options.travel(key==="y"||event.shiftKey?"redo":"undo");return;}
    if(event.ctrlKey||event.metaKey||!zone||readZoneTool(OBR.room.id).target!==zone.id)return;
    const paths=pathsOf(zone),pathIndex=options.branchMode?selected?.pathIndex??-1:0,path=paths[pathIndex];if(!path)return;
    if(options.branchMode&&selected&&selected.kind!=="width"&&event.shiftKey&&(key==="delete"||key==="backspace")){save(zone,null,pathIndex,scopeFor(zone));return;}
    let next:FlowPath|null=null;
    if(options.branchMode&&selected?.kind==="vertex"&&key==="j"){next=reconnectBranchEndpoint(zone,path,selected.index);if(next)save(zone,next,pathIndex,scopeFor(zone));else options.notify("branchInvalid","ERROR");return;}
    if(options.branchMode&&selected?.kind==="vertex"&&key==="u"){next=disconnectBranchEndpoint(path,selected.index);if(next)save(zone,next,pathIndex,scopeFor(zone));else options.notify("branchInvalid","ERROR");return;}
    if(key==="r")next=reverseFlow(path);
    else if(selected?.kind==="vertex"&&(key==="delete"||key==="backspace"))next=removeFlowVertex(zone,path,selected.index);
    else if(selected?.kind==="segment"&&key==="enter")next=insertFlowVertex(zone,path,selected.index,selected.point);
    else if((selected?.kind==="vertex"||selected?.kind==="width")&&(key==="+"||key==="="||key==="-"))next=adjustFlowWidth(zone,path,selected.index,key==="-"?-5:5);
    else if(selected?.kind==="segment"&&(key==="+"||key==="="||key==="-"))next=adjustFlowSpeed(zone,path,selected.index,key==="-"?-5:5);
    else return;
    if(next)save(zone,next,pathIndex,scopeFor(zone),!options.branchMode&&key==="r");else options.notify("flowInvalid","ERROR");
   }
  });registered=true;
 }};
}
