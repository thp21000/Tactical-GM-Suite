import {ZONE_TOOL_ID,ZONE_PLAY_MODE,isZoneEditing,showZoneOutlines,isZoneEditorGuide} from "./zonePaletteModel";
import {FLUID_MAP_KINDS,FLUID_MAP_COLORS,canPlaceFluidFeature,appendMapFluidFeature} from "./fluidMapToolModel";
import {appendPolygonFluidFeature,polygonFluidFeature} from "./fluidMapToolModel";
import {MAX_FLUID_POLYGON_POINTS,fluidPolygonOffsets} from "./fluidPolygonModel";
import type {FluidFeature} from "./fluidFeatureModel";
import {appendFlowPoint,canDrawFlow,mapFlowPath,writeMapFlow,branchPointLimit,snapBranchPoint,mapBranchPath,appendMapBranch} from "./flowMapToolModel";
import {MAX_FLOW_SEGMENTS} from "./fluidFlowModel";
import {MAX_BRANCH_SEGMENTS} from "./fluidNetworkModel";
import {createFlowHandleController} from "./flowHandleTool";
import {createFluidHandleController} from "./fluidHandleTool";
import {createZoneVertexController} from "./zoneVertexTool";
import {zoneToolKey} from "./zoneToolSettings";
import {readZoneTool,type ZoneToolSettings} from "./zoneToolSettings";
import {createZoneHistory,type ZoneHistoryEntry} from "./zoneHistory";
import OBR,{buildShape,buildCurve,type Item} from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribePlayerChange,subscribeSceneReady,subscribeSceneMetadata} from "../../core/obr/sdkEvents";
import {translate} from "../../i18n/translate";
import {createZone,appendZoneOperation,makeBrush,zoneOperations,makeDragShape,makePolygon,MAX_VERTICES,ZONE_SCENE_KEY,LOCAL_ZONE_OUTLINES,parseZones,type ZonePoint,type PaintedShape,type ZoneScene,type EnvironmentZone} from "./zoneModel";
import {writeZones} from "./zoneSceneService";
const TOOL=ZONE_TOOL_ID,OUTLINE=TOOL+"/outline";
const modes=["rect","circle","poly","brush","erase"] as const;
const actions=["undo","redo"] as const;
type Mode=typeof modes[number];
let initialized=false;
export function setupEnvironmentZoneTool(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  const enabled=()=>readPreferences().moduleStates[MODULE_IDS.ENVIRONMENT]===true;
  const tr=(key:string)=>translate(readPreferences().language,"environment.zones."+key);
  const notify=(key:string,variant:"INFO"|"ERROR"|"SUCCESS"="INFO")=>void OBR.notification.show(tr(key),variant).catch(()=>undefined);
  let lastDragEnd=0,activeTool:string|undefined,activeMode:string|undefined,viewTicket=0;
  let epoch=0,role:string|undefined,queue=Promise.resolve(),registered="",outlineSignature="",outlineTicket=0;
  const history=createZoneHistory();
  let drawing:{mode:Mode;points:ZonePoint[];epoch:number;room:string;settings:ZoneToolSettings;radius:number;radiusReady?:Promise<number|null>;overflow?:boolean;update?:(fn:(item:Item)=>void)=>void;stop?:()=>void}|null=null;
  type FluidDrag={kind:FluidFeature["kind"];center:ZonePoint;edge:ZonePoint;target:string;scene:number;room:string;base:Promise<EnvironmentZone|undefined>;update?:(fn:(item:Item)=>void)=>void;stop?:()=>void};
  let fluid:FluidDrag|null=null;
  const cancelFluid=()=>{const old=fluid;fluid=null;old?.stop?.();};
  type FlowDrawing={branch?:boolean;limit?:number;polygonKind?:"rock"|"mask";points:ZonePoint[];hover:ZonePoint;scene:number;room:string;target:string;base:Promise<EnvironmentZone|undefined>;update?:(fn:(item:Item)=>void)=>void;stop?:()=>void};
  let flowDrawing:FlowDrawing|null=null,flowSaving=false;
  const cancelFlow=()=>{const old=flowDrawing;flowDrawing=null;old?.stop?.();};
  const cancel=()=>{const old=drawing;drawing=null;old?.stop?.();cancelFluid();cancelFlow();};
  const valid=(scene:number,room:string)=>enabled()&&role==="GM"&&scene===epoch&&room===OBR.room.id;
  const enqueue=(work:()=>Promise<void>)=>{queue=queue.catch(()=>undefined).then(work).catch(error=>console.warn("[TGM zones]",error));};
  const preview=(d:NonNullable<typeof drawing>)=>{
   const a=d.points[0];
   const color=d.settings.erase?"#e66a66":"#3994d8";
   if((d.mode==="brush"||d.mode==="erase"))return buildCurve().points([{x:0,y:0},{x:0.1,y:0}]).position(a).tension(0).closed(false).fillOpacity(0).strokeColor(color).strokeOpacity(.45).strokeWidth(d.radius*2).layer("CONTROL").locked(true).disableHit(true).build();
   return (d.mode==="poly"?buildCurve().points([{x:0,y:0}]).position(a).tension(0).closed(false):buildShape().shapeType(d.mode==="rect"?"RECTANGLE":"CIRCLE").width(0).height(0).position(a)).fillColor(color).fillOpacity(.16).strokeColor(color).strokeOpacity(.9).strokeWidth(3).layer("CONTROL").locked(true).disableHit(true).build();
  };
  const updatePreview=(d:NonNullable<typeof drawing>,p:ZonePoint)=>{
   d.update?.(item=>{
    const draft=item as Item&{width?:number;height?:number;points?:ZonePoint[];closed?:boolean};
    const a=d.points[0];
    if(d.mode==="rect"){draft.position={x:Math.min(a.x,p.x),y:Math.min(a.y,p.y)};draft.width=Math.abs(a.x-p.x);draft.height=Math.abs(a.y-p.y);}
    else if(d.mode==="circle"){draft.width=draft.height=2*Math.hypot(p.x-a.x,p.y-a.y);}
    else {draft.points=[...d.points,p].map(q=>({x:q.x-a.x,y:q.y-a.y}));draft.closed=d.mode==="poly"&&d.points.length>=2;}
   });
  };
  const start=(mode:Mode,p:ZonePoint)=>{
   cancel();if(!valid(epoch,OBR.room.id))return;
   const settings=readZoneTool(OBR.room.id);if(mode==="erase")settings.erase=true;
   if(settings.erase&&!settings.target){notify("selectZone","ERROR");return;}
   const d:NonNullable<typeof drawing>={mode,points:[p],epoch,room:OBR.room.id,settings,radius:75};drawing=d;
   if(mode==="brush"||mode==="erase"){
    d.radiusReady=OBR.scene.grid.getDpi().then(dpi=>{if(!Number.isFinite(dpi)||dpi<=0)return null;const r=Math.max(1,Math.min(10000,dpi*settings.radius));d.radius=r;if(drawing===d)d.update?.(item=>{(item as Item&{strokeWidth:number}).strokeWidth=r*2;});return r;}).catch(()=>null);
   }
   void OBR.interaction.startItemInteraction(preview(d)).then(([update,stop])=>{
    if(drawing!==d||!valid(d.epoch,d.room)){stop();return;}
    d.update=update as typeof d.update;d.stop=stop;
    if(d.radiusReady)d.update?.(item=>{(item as Item&{strokeWidth:number}).strokeWidth=d.radius*2;});
   }).catch(error=>console.warn("[TGM zone preview]",error));
  };
  const finish=(shape:PaintedShape|null,brushEnd?:ZonePoint)=>{
   const d=drawing;cancel();if(!d||!valid(d.epoch,d.room))return;
   if((!shape&&!brushEnd)||d.overflow){notify("failed","ERROR");return;}
   enqueue(async()=>{
    try{
     const current=()=>valid(d.epoch,d.room);
     if(!current())return;
     if(brushEnd){const radius=await d.radiusReady;if(!current())return;shape=radius?makeBrush([...d.points,brushEnd],radius):null;}
     if(!shape){notify("failed","ERROR");return;}const painted=shape;
     let before:ZoneScene|undefined;
     const next=await writeZones(current,old=>{
      before=old;
      if(d.settings.target)return appendZoneOperation(old,d.settings.target,{shape:painted,...(d.settings.erase?{erase:true as const}:{})});
      if(d.settings.erase)return null;
      const id=crypto.randomUUID(),name=tr("defaultName")+" "+(old.zones.length+1);
      if(painted.k!=="brush")return createZone(old,id,name,painted);
      const created=createZone(old,id,name,{k:"circle",x:painted.p[0],y:painted.p[1],r:painted.r});
      return created?appendZoneOperation(created,id,{shape:painted}):null;
     });
     if(current()&&next&&before)history.record(before,next);
     if(current())notify(next?(d.settings.target?"updated":"created"):"failed",next?"SUCCESS":"ERROR");
    }catch(error){console.warn("[TGM zone save]",error);if(valid(d.epoch,d.room))notify("failed","ERROR");}
   });
  };
  const fluidCurrent=(d:FluidDrag)=>valid(d.scene,d.room)&&readZoneTool(d.room).target===d.target;
  const startFluid=(kind:FluidFeature["kind"],center:ZonePoint)=>{
   cancel();const room=OBR.room.id,scene=epoch,target=readZoneTool(room).target;
   if(!valid(scene,room))return;if(!target){notify("selectZone","ERROR");return;}
   const base=OBR.scene.getMetadata().then(meta=>parseZones(meta[ZONE_SCENE_KEY]).zones.find(z=>z.id===target)).catch(()=>undefined);
   const d:FluidDrag={kind,center,edge:center,target,scene,room,base};fluid=d;
   const color=FLUID_MAP_COLORS[kind];
   void OBR.interaction.startItemInteraction(buildShape().shapeType("CIRCLE").position(center).width(0).height(0).fillColor(color).fillOpacity(.22).strokeColor(color).strokeOpacity(1).strokeWidth(3).layer("CONTROL").locked(true).disableHit(true).build()).then(([update,stop])=>{
    if(fluid!==d||!fluidCurrent(d)){stop();return;}
    d.update=update as FluidDrag["update"];d.stop=stop;
    moveFluid(d.edge);
   }).catch(error=>console.warn("[TGM fluid preview]",error));
  };
  const moveFluid=(edge:ZonePoint)=>{
   const d=fluid;if(!d||!fluidCurrent(d))return;d.edge=edge;
   const diameter=2*Math.min(10000,Math.hypot(edge.x-d.center.x,edge.y-d.center.y));
   d.update?.(item=>{const shape=item as Item&{width:number;height:number};shape.width=shape.height=diameter;});
  };
  const finishFluid=(edge:ZonePoint)=>{
   const d=fluid;cancelFluid();if(!d||!fluidCurrent(d))return;
   enqueue(async()=>{try{
    const current=()=>fluidCurrent(d),expected=await d.base;if(!current())return;
    if(!expected||!canPlaceFluidFeature(expected)){notify("fluidUnavailable","ERROR");return;}
    let before:ZoneScene|undefined;
    const next=await writeZones(current,old=>{before=old;return appendMapFluidFeature(old,expected,d.kind,d.center,edge);});
    if(current()&&next&&before){history.record(before,next);notify("updated","SUCCESS");}
    else if(current())notify("fluidInvalid","ERROR");
   }catch{if(fluidCurrent(d))notify("failed","ERROR");}});
  };
  const flowCurrent=(d:FlowDrawing)=>valid(d.scene,d.room)&&readZoneTool(d.room).target===d.target;
  const showFlow=(d:FlowDrawing)=>{
   const a=d.points[0],points=d.points.length<(d.polygonKind?MAX_FLUID_POLYGON_POINTS:d.branch?(d.limit??MAX_BRANCH_SEGMENTS+1):MAX_FLOW_SEGMENTS+1)?[...d.points,d.hover]:d.points;
   d.update?.(item=>{const curve=item as Item&{points:ZonePoint[];closed:boolean};curve.position=a;curve.points=points.map(p=>({x:p.x-a.x,y:p.y-a.y}));curve.closed=!!d.polygonKind&&points.length>=3;});
  };
  const flowClick=(point:ZonePoint,polygonKind?:"rock"|"mask",branch=false)=>{
   if(flowSaving||!valid(epoch,OBR.room.id))return;
   if(flowDrawing){
    if(!flowCurrent(flowDrawing)){cancelFlow();return;}
    if(flowDrawing.branch&&flowDrawing.limit===undefined)return;
    if(branch&&flowDrawing.points.length>=(flowDrawing.limit??0)){notify("branchInvalid","ERROR");return;}
    const points=polygonKind?(flowDrawing.points.length<MAX_FLUID_POLYGON_POINTS&&Number.isFinite(point.x)&&Number.isFinite(point.y)&&Math.abs(point.x)<=1000000&&Math.abs(point.y)<=1000000?[...flowDrawing.points,point]:null):appendFlowPoint(flowDrawing.points,point);
    if(!points){notify(polygonKind?"fluidPolygonInvalid":"flowPointLimit","ERROR");return;}
    flowDrawing.points=points;flowDrawing.hover=points[points.length-1];showFlow(flowDrawing);return;
   }
   const room=OBR.room.id,target=readZoneTool(room).target,scene=epoch;
   if(!target){notify("selectZone","ERROR");return;}
   const points=appendFlowPoint([],point);if(!points)return;
   const base=OBR.scene.getMetadata().then(meta=>parseZones(meta[ZONE_SCENE_KEY]).zones.find(z=>z.id===target)).catch(()=>undefined);
   const d:FlowDrawing={polygonKind,branch,points,hover:points[0],scene,room,target,base};flowDrawing=d;
   void base.then(zone=>{
    if(flowDrawing!==d||!flowCurrent(d))return;
    if(branch){
     const limit=branchPointLimit(zone),snap=zone?snapBranchPoint(zone,point):null;
     if(!limit||!snap){cancelFlow();notify("branchInvalid","ERROR");return;}
     d.limit=limit;d.points=[snap];d.hover=snap;showFlow(d);
    }else if(polygonKind?!canPlaceFluidFeature(zone):!canDrawFlow(zone)){cancelFlow();notify(polygonKind?"fluidUnavailable":"flowUnavailable","ERROR");}
    else if(!polygonKind&&zone?.fx?.flow)notify("flowReplace","INFO");
   });
   void OBR.interaction.startItemInteraction(buildCurve().position(points[0]).points([{x:0,y:0},{x:.1,y:0}]).closed(false).tension(0).fillColor(polygonKind?FLUID_MAP_COLORS[polygonKind]:"#32d5ae").fillOpacity(polygonKind?.22:0).strokeColor(polygonKind?FLUID_MAP_COLORS[polygonKind]:branch?"#f8cb70":"#32d5ae").strokeOpacity(1).strokeWidth(4).layer("CONTROL").locked(true).disableHit(true).build()).then(([update,stop])=>{
    if(flowDrawing!==d||!flowCurrent(d)){stop();return;}
    d.update=update as FlowDrawing["update"];d.stop=stop;showFlow(d);
   }).catch(error=>console.warn("[TGM flow preview]",error));
  };
  const finishFlow=(replace:boolean)=>{
   const d=flowDrawing;if(!d||flowSaving||!flowCurrent(d))return;flowSaving=true;
   // Keep the draft until checks succeed, so an invalid Enter or a replacement
   // requiring Shift+Enter does not discard the user's points.
   enqueue(async()=>{try{
    const expected=await d.base,current=()=>flowDrawing===d&&flowCurrent(d);
    if(!current())return;
    if(!expected||(d.polygonKind?!canPlaceFluidFeature(expected):!canDrawFlow(expected))){cancelFlow();notify(d.polygonKind?"fluidUnavailable":"flowUnavailable","ERROR");return;}
    if(!d.polygonKind&&!d.branch&&expected.fx?.flow&&!replace){notify("flowReplace","INFO");return;}
    if(d.polygonKind?!polygonFluidFeature(expected,d.polygonKind,d.points):d.branch?!mapBranchPath(expected,d.points,replace):!mapFlowPath(expected,d.points)){notify(d.polygonKind?"fluidPolygonInvalid":d.branch?"branchInvalid":"flowInvalid","ERROR");return;}
    let before:ZoneScene|undefined;
    const next=await writeZones(current,old=>{before=old;return d.polygonKind?appendPolygonFluidFeature(old,expected,d.polygonKind,d.points):d.branch?appendMapBranch(old,expected,d.points,replace):writeMapFlow(old,expected,d.points,replace);});
    if(current()&&next&&before){history.record(before,next);cancelFlow();notify("updated","SUCCESS");}
    else if(current()){cancelFlow();notify("conflict","ERROR");}
   }catch{if(flowDrawing===d&&flowCurrent(d)){cancelFlow();notify("failed","ERROR");}}finally{flowSaving=false;}});
  };
  const travel=(direction:"undo"|"redo")=>{
   const scene=epoch,room=OBR.room.id;
   enqueue(async()=>{try{
    const current=()=>valid(scene,room);let entry:ZoneHistoryEntry|undefined;
    const next=await writeZones(current,old=>{const prepared=history.prepare(direction,old);if(!prepared)return null;entry=prepared.entry;return prepared.value;});
    if(current()&&next&&entry){history.accept(direction,entry);notify(direction==="undo"?"undone":"redone","SUCCESS");}
    else if(current())notify("historyUnavailable","INFO");
   }catch{if(valid(scene,room))notify("failed","ERROR");}});
  };
  const vertices=createZoneVertexController({tool:TOOL,valid:()=>valid(epoch,OBR.room.id),scope:()=>{const scene=epoch,room=OBR.room.id;return ()=>valid(scene,room);},cleanupScope:()=>{const scene=epoch,room=OBR.room.id;return ()=>scene===epoch&&room===OBR.room.id;},notify,record:(before,after)=>history.record(before,after),travel});
  const fluidHandles=createFluidHandleController({tool:TOOL,valid:()=>valid(epoch,OBR.room.id),scope:()=>{const scene=epoch,room=OBR.room.id;return ()=>valid(scene,room);},cleanupScope:()=>{const scene=epoch,room=OBR.room.id;return ()=>scene===epoch&&room===OBR.room.id;},notify,record:(before,after)=>history.record(before,after),travel,enqueue});
  const flowHandles=createFlowHandleController({tool:TOOL,valid:()=>valid(epoch,OBR.room.id),scope:()=>{const scene=epoch,room=OBR.room.id;return ()=>valid(scene,room);},cleanupScope:()=>{const scene=epoch,room=OBR.room.id;return ()=>scene===epoch&&room===OBR.room.id;},notify,record:(before,after)=>history.record(before,after),travel,enqueue});
  const branchHandles=createFlowHandleController({tool:TOOL,branchMode:true,valid:()=>valid(epoch,OBR.room.id),scope:()=>{const scene=epoch,room=OBR.room.id;return ()=>valid(scene,room);},cleanupScope:()=>{const scene=epoch,room=OBR.room.id;return ()=>scene===epoch&&room===OBR.room.id;},notify,record:(before,after)=>history.record(before,after),travel,enqueue});
  const outline=()=>{
   const ticket=++outlineTicket;
   enqueue(async()=>{
    const scene=epoch,room=OBR.room.id,current=()=>scene===epoch&&room===OBR.room.id&&ticket===outlineTicket;
    if(!current()||!await OBR.scene.isReady()||!current())return;
    const meta=await OBR.scene.getMetadata();if(!current())return;
    const editing=enabled()&&role==="GM"&&isZoneEditing(activeTool,activeMode);
    const wanted=showZoneOutlines(enabled(),role==="GM",localStorage.getItem(LOCAL_ZONE_OUTLINES)==="1",activeTool,activeMode)?parseZones(meta[ZONE_SCENE_KEY]).zones:[];
    const signature=JSON.stringify([scene,room,editing,wanted]);if(signature===outlineSignature)return;
    const items=await OBR.scene.local.getItems(i=>editing?i.metadata[OUTLINE]===true:isZoneEditorGuide(i));if(!current())return;
    outlineSignature="";
    if(items.length)await OBR.scene.local.deleteItems(items.map(i=>i.id));
    if(!current())return;
    const add=wanted.flatMap(z=>zoneOperations(z).map(op=>{
     const s=op.shape;
     const b=s.k==="brush"?buildCurve().position({x:s.p[0],y:s.p[1]}).points(Array.from({length:Math.max(2,s.p.length/2)},(_,i)=>({x:(s.p[Math.min(i*2,s.p.length-2)]-s.p[0])+(s.p.length===2&&i===1?.1:0),y:s.p[Math.min(i*2+1,s.p.length-1)]-s.p[1]}))).closed(false).tension(0):s.k==="poly"?buildCurve().position({x:s.p[0],y:s.p[1]}).points(Array.from({length:s.p.length/2},(_,i)=>({x:s.p[2*i]-s.p[0],y:s.p[2*i+1]-s.p[1]}))).closed(true).tension(0):buildShape().shapeType(s.k==="rect"?"RECTANGLE":"CIRCLE").position({x:s.x,y:s.y}).width(s.k==="rect"?s.w:s.r*2).height(s.k==="rect"?s.h:s.r*2);
     return b.fillOpacity(0).strokeColor(op.erase?"#e66a66":z.enabled?"#3994d8":"#8a8a8a").strokeOpacity(s.k==="brush"?.35:.9).strokeWidth(s.k==="brush"?s.r*2:3).strokeDash(s.k==="brush"?[]:[8,5]).layer("CONTROL").locked(true).disableHit(true).metadata({[OUTLINE]:true}).build();
    }));
    for(const z of wanted){
     for(const feature of z.fx?.features??[]){
      const color=FLUID_MAP_COLORS[feature.kind];
      add.push((feature.polygon?buildCurve().position({x:feature.x,y:feature.y}).points(fluidPolygonOffsets(feature.polygon,feature.r)).closed(true).tension(0):buildShape().shapeType("CIRCLE").position({x:feature.x,y:feature.y}).width(feature.r*2).height(feature.r*2)).fillOpacity(0).strokeColor(color).strokeOpacity(.95).strokeWidth(3).strokeDash([6,4]).layer("CONTROL").locked(true).disableHit(true).metadata({[OUTLINE]:true}).build());
     }
     for(const [index,path] of (z.fx?.branches??[]).entries()){
      const a={x:path.p[0],y:path.p[1]},color=index===0?"#f8cb70":"#e6a5ff";
      add.push(buildCurve().position(a).points(Array.from({length:path.p.length/2},(_,i)=>({x:path.p[i*2]-a.x,y:path.p[i*2+1]-a.y}))).closed(false).tension(0).fillOpacity(0).strokeColor(color).strokeOpacity(.95).strokeWidth(4).layer("CONTROL").locked(true).disableHit(true).metadata({[OUTLINE]:true}).build());
     }
     const path=z.fx?.flow;if(!path)continue;
     const a={x:path.p[0],y:path.p[1]},b={x:path.p[path.p.length-2],y:path.p[path.p.length-1]};
     add.push(buildCurve().position(a).points(Array.from({length:path.p.length/2},(_,i)=>({x:path.p[i*2]-a.x,y:path.p[i*2+1]-a.y}))).closed(false).tension(0).fillOpacity(0).strokeColor("#32d5ae").strokeOpacity(.95).strokeWidth(4).layer("CONTROL").locked(true).disableHit(true).metadata({[OUTLINE]:true}).build());
     for(const [p,color] of [[a,"#32d5ae"],[b,"#f5ae45"]] as const)add.push(buildShape().shapeType("CIRCLE").position(p).width(12).height(12).fillColor(color).fillOpacity(.9).strokeColor(color).strokeOpacity(1).strokeWidth(2).layer("CONTROL").locked(true).disableHit(true).metadata({[OUTLINE]:true}).build());
    }
    if(add.length)await OBR.scene.local.addItems(add);
    if(current())outlineSignature=signature;
   });
  };
  const clearEditing=()=>{cancel();vertices.stop();fluidHandles.stop();flowHandles.stop();branchHandles.stop();outlineSignature="";outline();};
  const syncView=()=>{
   const ticket=++viewTicket,scene=epoch,room=OBR.room.id;
   void Promise.all([OBR.tool.getActiveTool(),OBR.tool.getActiveToolMode()]).then(([t,m])=>{
    if(ticket!==viewTicket||scene!==epoch||room!==OBR.room.id)return;
    const changed=t!==activeTool||m!==activeMode;activeTool=t;activeMode=m;
    if(!isZoneEditing(t,m)){if(changed||outlineSignature==="")clearEditing();}
    else if(changed){outlineSignature="";outline();}
   }).catch(()=>{if(ticket===viewTicket&&scene===epoch&&room===OBR.room.id){activeTool=activeMode=undefined;clearEditing();}});
  };
  const remove=async()=>{await vertices.remove();await fluidHandles.remove();await flowHandles.remove();await branchHandles.remove();await OBR.tool.removeMode(TOOL+"/branch-draw").catch(()=>undefined);await OBR.tool.removeMode(ZONE_PLAY_MODE).catch(()=>undefined);await OBR.tool.removeMode(TOOL+"/flow-draw").catch(()=>undefined);for(const kind of ["rock","mask"])await OBR.tool.removeMode(TOOL+"/fluid-"+kind+"-poly").catch(()=>undefined);for(const action of actions)await OBR.tool.removeAction(TOOL+"/"+action).catch(()=>undefined);for(const kind of FLUID_MAP_KINDS)await OBR.tool.removeMode(TOOL+"/fluid-"+kind).catch(()=>undefined);for(const mode of modes)await OBR.tool.removeMode(TOOL+"/"+mode).catch(()=>undefined);await OBR.tool.remove(TOOL).catch(()=>undefined);};
  const refresh=()=>{
   cancel();outline();
   enqueue(async()=>{
    const signature=enabled()&&role==="GM"?readPreferences().language:"off";if(signature===registered)return;
    await remove();registered="";
    if(signature==="off"){registered=signature;return;}
    const icon=(name:string)=>new URL("environment-zone-"+name+".svg",window.location.href).href;
    try{
     await OBR.tool.create({id:TOOL,icons:[{icon:icon("rect"),label:tr("tool"),filter:{roles:["GM"]}}],disabled:{roles:["PLAYER"]},defaultMode:TOOL+"/rect"});
     await OBR.tool.createMode({id:ZONE_PLAY_MODE,icons:[{icon:icon("play"),label:tr("playView"),filter:{activeTools:[TOOL],roles:["GM"]}}],cursors:[{cursor:"default"}],onActivate(){activeTool=TOOL;activeMode=ZONE_PLAY_MODE;clearEditing();}});
     for(const mode of modes){
      await OBR.tool.createMode({id:TOOL+"/"+mode,icons:[{icon:icon(mode),label:tr(mode),filter:{activeTools:[TOOL],roles:["GM"]}}],cursors:[{cursor:"crosshair"}],
       onActivate(){if(enabled()&&role==="GM")notify(mode==="poly"?"polygonHelp":"drag");},
       onDeactivate:cancel,
       onToolDragStart(_,event){if(mode!=="poly")start(mode,event.pointerPosition);},
       onToolDragMove(_,event){if(drawing?.mode===mode&&mode!=="poly"){if(mode==="brush"||mode==="erase"){const d=drawing,last=d.points[d.points.length-1],p=event.pointerPosition;if(Math.hypot(p.x-last.x,p.y-last.y)>=Math.max(1,d.radius*.12)){if(d.points.length>=511)d.overflow=true;else d.points.push(p);}}updatePreview(drawing,event.pointerPosition);}},
       onToolDragEnd(_,event){if(drawing?.mode===mode&&mode!=="poly"){lastDragEnd=Date.now();if(mode==="brush"||mode==="erase")finish(null,event.pointerPosition);else finish(makeDragShape(mode,drawing.points[0],event.pointerPosition));}},
       onToolDragCancel:cancel,
       onToolClick(_,event){
        if(!valid(epoch,OBR.room.id))return false;
        if(mode==="brush"||mode==="erase"){if(Date.now()-lastDragEnd<180)return false;start(mode,event.pointerPosition);if(drawing?.mode===mode)finish(null,event.pointerPosition);return false;}
        if(mode!=="poly")return false;
        if(drawing?.mode!=="poly")start(mode,event.pointerPosition);
        else if(drawing.points.length<MAX_VERTICES){drawing.points.push(event.pointerPosition);updatePreview(drawing,event.pointerPosition);}
        return false;
       },
       onToolMove(_,event){if(mode==="poly"&&drawing?.mode==="poly")updatePreview(drawing,event.pointerPosition);},
       onKeyDown(_,event){
        if(event.repeat)return;
        if(!drawing&&(event.key==="z"||event.key==="Z"||event.key==="y"||event.key==="Y")&&(event.ctrlKey||event.metaKey)){travel(event.key.toLowerCase()==="y"||event.shiftKey?"redo":"undo");return;}
        if(!drawing||drawing.mode!==mode)return;
        if(event.key==="Escape"){cancel();notify("cancelled");}
        else if(mode==="poly"&&event.key==="Enter")finish(makePolygon(drawing.points));
        else if(mode==="poly"&&event.key==="Backspace"&&drawing.points.length>1){drawing.points.pop();updatePreview(drawing,drawing.points[drawing.points.length-1]);}
       }
      });
     }
     await vertices.register(icon("vertices"),tr("vertices"));
     for(const kind of FLUID_MAP_KINDS)await OBR.tool.createMode({id:TOOL+"/fluid-"+kind,icons:[{icon:icon("fluid-"+kind),label:tr("fluid-"+kind),filter:{activeTools:[TOOL],roles:["GM"]}}],cursors:[{cursor:"crosshair"}],
      onActivate(){if(valid(epoch,OBR.room.id))notify("fluidDragHelp");},onDeactivate:cancelFluid,
      onToolDragStart(_,event){startFluid(kind,event.pointerPosition);},
      onToolDragMove(_,event){if(fluid?.kind===kind)moveFluid(event.pointerPosition);},
      onToolDragEnd(_,event){if(fluid?.kind===kind)finishFluid(event.pointerPosition);},
      onToolDragCancel:cancelFluid,
      onKeyDown(_,event){if(event.repeat)return;if(event.key==="Escape"){cancelFluid();notify("cancelled");}else if(!fluid&&(event.ctrlKey||event.metaKey)&&["z","y"].includes(event.key.toLowerCase()))travel(event.key.toLowerCase()==="y"||event.shiftKey?"redo":"undo");}
     });
     for(const kind of ["rock","mask"] as const){
      const mode="fluid-"+kind+"-poly";
      await OBR.tool.createMode({id:TOOL+"/"+mode,icons:[{icon:icon(mode),label:tr(mode),filter:{activeTools:[TOOL],roles:["GM"]}}],cursors:[{cursor:"crosshair"}],
       onActivate(){if(valid(epoch,OBR.room.id))notify("fluidPolygonHelp");},onDeactivate:cancelFlow,
       onToolClick(_,event){flowClick(event.pointerPosition,kind);return false;},
       onToolMove(_,event){if(flowDrawing&&flowCurrent(flowDrawing)&&!flowSaving){flowDrawing.hover=event.pointerPosition;showFlow(flowDrawing);}},
       onKeyDown(_,event){if(event.repeat)return;const key=event.key.toLowerCase();
        if(key==="escape"){cancelFlow();notify("cancelled");return;}if(flowSaving)return;
        const d=flowDrawing;
        if(!d){if((event.ctrlKey||event.metaKey)&&["z","y"].includes(key))travel(key==="y"||event.shiftKey?"redo":"undo");return;}
        if(key==="enter")finishFlow(false);
        else if(key==="backspace"){if(d.points.length>1){d.points.pop();d.hover=d.points[d.points.length-1];showFlow(d);}else cancelFlow();}
       }
      });
     }
     await fluidHandles.register(icon("fluid-edit"),tr("fluidEdit"));
     await OBR.tool.createMode({id:TOOL+"/flow-draw",icons:[{icon:icon("flow-draw"),label:tr("flowDraw"),filter:{activeTools:[TOOL],roles:["GM"]}}],cursors:[{cursor:"crosshair"}],
      onActivate(){if(valid(epoch,OBR.room.id))notify("flowDrawHelp");},onDeactivate:cancelFlow,
      onToolClick(_,event){flowClick(event.pointerPosition);return false;},
      onToolMove(_,event){if(flowDrawing&&flowCurrent(flowDrawing)&&!flowSaving){flowDrawing.hover=event.pointerPosition;showFlow(flowDrawing);}},
      onKeyDown(_,event){
       if(event.repeat)return;const key=event.key.toLowerCase();
       if(key==="escape"){cancelFlow();notify("cancelled");return;}
       if(flowSaving)return;
       const d=flowDrawing;
       if(!d){if((event.ctrlKey||event.metaKey)&&["z","y"].includes(key))travel(key==="y"||event.shiftKey?"redo":"undo");return;}
       if(key==="enter")finishFlow(event.shiftKey);
       else if(key==="backspace"){if(d.points.length>1){d.points.pop();d.hover=d.points[d.points.length-1];showFlow(d);}else cancelFlow();}
      }
     });
     await flowHandles.register(icon("flow-edit"),tr("flowEdit"));
     await OBR.tool.createMode({id:TOOL+"/branch-draw",icons:[{icon:icon("branch-draw"),label:tr("branchDraw"),filter:{activeTools:[TOOL],roles:["GM"]}}],cursors:[{cursor:"crosshair"}],
      onActivate(){if(valid(epoch,OBR.room.id))notify("branchDrawHelp");},onDeactivate:cancelFlow,
      onToolClick(_,event){flowClick(event.pointerPosition,undefined,true);return false;},
      onToolMove(_,event){if(flowDrawing&&flowCurrent(flowDrawing)&&!flowSaving){flowDrawing.hover=event.pointerPosition;showFlow(flowDrawing);}},
      onKeyDown(_,event){
       if(event.repeat)return;const key=event.key.toLowerCase();
       if(key==="escape"){cancelFlow();notify("cancelled");return;}
       if(flowSaving)return;const d=flowDrawing;
       if(!d){if((event.ctrlKey||event.metaKey)&&["z","y"].includes(key))travel(key==="y"||event.shiftKey?"redo":"undo");return;}
       if(!d.branch||d.limit===undefined)return;
       if(key==="enter")finishFlow(event.shiftKey);
       else if(key==="backspace"){if(d.points.length>1){d.points.pop();d.hover=d.points[d.points.length-1];showFlow(d);}else cancelFlow();}
      }
     });
     await branchHandles.register(icon("branch-edit"),tr("branchEdit"));
     for(const action of actions)await OBR.tool.createAction({id:TOOL+"/"+action,icons:[{icon:icon(action),label:tr(action),filter:{activeTools:[TOOL],roles:["GM"]}}],onClick(){if(valid(epoch,OBR.room.id))travel(action);}});
     registered=signature;syncView();
    }catch(error){await remove();throw error;}
   });
  };
  OBR.tool.onToolChange(id=>{if(id!==TOOL){activeTool=id;activeMode=undefined;clearEditing();}syncView();});
  OBR.tool.onToolModeChange(()=>syncView());
  subscribeSceneReady(()=>{epoch++;viewTicket++;activeTool=activeMode=undefined;history.clear();clearEditing();syncView();});
  let seen="";
  subscribeSceneMetadata(meta=>{const sig=JSON.stringify(meta[ZONE_SCENE_KEY]??null);if(sig!==seen){seen=sig;outline();}});
  subscribePlayerChange(player=>{if(role!==player.role){role=player.role;epoch++;history.clear();vertices.stop();fluidHandles.stop();flowHandles.stop();branchHandles.stop();refresh();}});
  void OBR.player.getRole().then(next=>{if(role===undefined){role=next;refresh();}}).catch(console.warn);
  window.addEventListener("storage",event=>{if(event.key===LOCAL_ZONE_OUTLINES)outline();else if(event.key===zoneToolKey(OBR.room.id)){cancel();outline();}else if(event.key===STORAGE_KEYS.PREFERENCES||event.key===null)refresh();});
  refresh();syncView();
 });
}
