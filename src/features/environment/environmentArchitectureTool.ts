import {architectureElevationKey,parseEditElevation,elevationOf} from "./architectureElevationModel";
import OBR,{buildCurve,buildShape,buildPath,Command,isCurve,type Item} from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribePlayerChange,subscribeSceneReady,subscribeSceneMetadata} from "../../core/obr/sdkEvents";
import {translate} from "../../i18n/translate";
import {ARCHITECTURE_TOOL as TOOL,ARCHITECTURE_KEY,ARCHITECTURE_GUIDE,architectureGuideOwned,appendWallPoint,newWallPath,addWallPath,parseArchitecture,obstacleSight,type WallPoint,type WallKind,type WallPath} from "./architectureModel";
import {closestVertex,closestSegment,moveObstacleVertex,replaceObstacle,toggleObstacleDoor,cycleObstacleSight,openingControls,hitOpeningControl,cutObstacleDoor,curvedWallPoints,architectureSnapTarget} from "./architectureEditModel";
import type {ArchitectureScene} from "./architectureModel";
import {writeArchitecture} from "./architectureService";
import {createRenderQueue} from "./environmentRenderQueue";
import {architectureLineStyle,openingGlyph,openingButtonPath,ARCHITECTURE_OPEN_BUTTON,ARCHITECTURE_SELECT_PATH,ARCHITECTURE_SELECT_SIGNATURE} from "./architectureSelectionModel";
const modes=["line","path","polygon","curve","door","window","edit","cut","cutWindow","operate","play"] as const;
type Mode=typeof modes[number];
let initialized=false;
const OPENING_RADIUS=16;
const color=(p:Parameters<typeof architectureLineStyle>[0])=>architectureLineStyle(p,false).color;
function guide(points:WallPoint[],closed:boolean,stroke:string,owned=false,opacity=.95,width=4,dash:number[]=[]){
 const a=points[0];
 return buildCurve().position(a).points(points.map(p=>({x:p.x-a.x,y:p.y-a.y}))).closed(closed).tension(0).fillOpacity(0).strokeColor(stroke).strokeOpacity(opacity).strokeWidth(width).strokeDash(dash).layer("CONTROL").locked(true).disableHit(true).metadata(owned?{[ARCHITECTURE_GUIDE]:true}:{}).build();
}
export function setupEnvironmentArchitectureTool(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  void import("./architectureSelectionBackground").then(m=>m.setupArchitectureSelection()).catch(error=>console.warn("[TGM architecture selection]",error));
  let epoch=0,role:string|undefined,mode:Mode|undefined,registered="",serial=Promise.resolve(),seen="";
  type Draft={points:WallPoint[];hover:WallPoint;mode:Mode;scene:number;room:string;update?:(fn:(item:Item)=>void)=>void;stop?:()=>void};
  let draft:Draft|null=null,saving=false;
  let snapshot:ArchitectureScene|null=null,scale=1,lastZoom=0;
  let openingButtons=new Map<string,Item>(),selectionSeen="",openingBusy=false;
  let cut:ReturnType<typeof closestSegment>=null;
  type Drag={path:WallPath;index:number;scene:number;room:string;stop?:()=>void;update?:(fn:(item:Item)=>void)=>void};
  let drag:Drag|null=null;
  const cancelDrag=()=>{const d=drag;drag=null;d?.stop?.();};
  const vertex=(p:WallPoint,stroke:string)=>buildShape().shapeType("CIRCLE").width(11/scale).height(11/scale).position(p).fillColor(stroke).fillOpacity(1).strokeColor("#ffffff").strokeOpacity(.9).strokeWidth(1.5/scale).layer("CONTROL").locked(true).disableHit(true).metadata({[ARCHITECTURE_GUIDE]:true}).build();
  const editElevation=()=>{try{return parseEditElevation(localStorage.getItem(architectureElevationKey(OBR.room.id)));}catch{return 0;}};
  const enabled=()=>role==="GM"&&readPreferences().moduleStates[MODULE_IDS.VISION]===true;
  const tr=(key:string)=>translate(readPreferences().language,"environment.architecture."+key);
  const notify=(key:string,variant:"INFO"|"ERROR"|"SUCCESS"="INFO")=>void OBR.notification.show(tr(key),variant).catch(()=>undefined);
  const same=(scene:number,room:string)=>scene===epoch&&room===OBR.room.id;
  const valid=(d:Draft)=>enabled()&&same(d.scene,d.room)&&mode===d.mode;
  const cancel=()=>{const old=draft;draft=null;old?.stop?.();cancelDrag();cut=null;};
  const enqueue=(work:()=>Promise<void>)=>{serial=serial.catch(()=>undefined).then(work).catch(error=>console.warn("[TGM architecture]",error));};
  const guides=createRenderQueue(async current=>{
   const scene=epoch,room=OBR.room.id,scope=()=>current()&&same(scene,room);
   if(!await OBR.scene.isReady()||!scope())return;
   if(drag)return;
   snapshot=null;openingButtons.clear();
   const items=await OBR.scene.local.getItems(architectureGuideOwned);if(!scope())return;
   if(items.length)await OBR.scene.local.deleteItems(items.map(i=>i.id));if(!scope())return;
   if(!enabled()||await OBR.player.getRole()!=="GM"||!scope())return;
   const meta=await OBR.scene.getMetadata();if(!scope())return;
   const state=parseArchitecture(meta[ARCHITECTURE_KEY]);if(!state)return;
   const zoom=await OBR.viewport.getScale();if(!scope()||drag)return;
   scale=Number.isFinite(zoom)&&zoom>0?Math.max(.01,zoom):1;
   const paths=state.paths.filter(p=>elevationOf(p)===editElevation());snapshot={...state,paths};
   const visible=paths;
   const editing=!!mode&&mode!=="play"&&mode!=="operate";
   const next:Item[]=visible.map(p=>{const style=architectureLineStyle(p,editing);return guide(p.points,p.closed,style.color,true,style.opacity,editing?4:3,style.dash);});
   // Local non-selectable icons. Only the obstruction line has a shared selection handle.
   for(const p of visible){
    for(const c of openingControls(p,OPENING_RADIUS)){
     const fill=color(p);
     // A local, native-selectable button in normal play; custom drawing
     // modes keep their own hit testing. The glyph remains non-interactive.
     const button=buildShape().shapeType("CIRCLE").width(c.radius*2).height(c.radius*2).position(c.position).fillColor("#111318").fillOpacity(.95).strokeColor(fill).strokeOpacity(1).strokeWidth(2.5).layer(mode===undefined?"POINTER":"CONTROL").zIndex(elevationOf(p)+10).disableAutoZIndex(true).locked(mode!==undefined).disableHit(mode!==undefined).metadata({[ARCHITECTURE_GUIDE]:true,[ARCHITECTURE_OPEN_BUTTON]:true,[ARCHITECTURE_SELECT_PATH]:p.id,[ARCHITECTURE_SELECT_SIGNATURE]:JSON.stringify(p)}).build();
     next.push(button);if(mode===undefined)openingButtons.set(button.id,button);
     const commands=openingGlyph(p).flatMap(stroke=>stroke.map(([x,y],i)=>[i===0?Command.MOVE:Command.LINE,x*c.radius/10,y*c.radius/10])) as Parameters<ReturnType<typeof buildPath>["commands"]>[0];
     next.push(buildPath().commands(commands).position(c.position).fillOpacity(0).strokeColor("#ffffff").strokeOpacity(1).strokeWidth(2.2).layer("CONTROL").locked(true).disableHit(true).metadata({[ARCHITECTURE_GUIDE]:true}).build());
    }
    const sight=obstacleSight(p);
    // Direction guides belong to architecture editing, not normal play.
    if(editing&&p.enabled&&!p.open&&(sight==="forward"||sight==="reverse")){
     const [a,b]=p.points,dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy),sign=sight==="forward"?1:-1;
     if(len>0){const m={x:(a.x+b.x)/2,y:(a.y+b.y)/2},n={x:-dy/len*sign,y:dx/len*sign},d=12/scale;next.push(guide([{x:m.x-dx/len*d*.5,y:m.y-dy/len*d*.5},{x:m.x+n.x*d*.7,y:m.y+n.y*d*.7},{x:m.x+dx/len*d*.5,y:m.y+dy/len*d*.5}],false,"#78d8ef",true));}
    }
   }
   if(mode==="edit")for(const p of visible)for(const v of p.points)next.push(vertex(v,color(p)));
   if((mode==="cut"||mode==="cutWindow")&&cut)next.push(vertex(cut.point,"#f3b35f"));
   if(next.length&&scope()&&enabled()&&await OBR.player.getRole()==="GM"&&scope())await OBR.scene.local.addItems(next);
  },error=>console.warn("[TGM architecture guides]",error),60);
  const show=(d:Draft)=>{
   const a=d.points[0],raw=[...d.points,d.hover],points=d.mode==="curve"&&raw.length===3?curvedWallPoints(raw)??raw:raw;
   d.update?.(item=>{const c=item as Item&{points:WallPoint[];closed:boolean};c.points=points.map(p=>({x:p.x-a.x,y:p.y-a.y}));if(isCurve(item))item.style.closed=d.mode==="polygon"&&points.length>=3;});
  };
  const finish=()=>{
   const d=draft;if(!d||saving||!valid(d))return;
   const kind:WallKind=d.mode==="door"||d.mode==="window"?d.mode:"wall";
   const points=d.mode==="curve"?curvedWallPoints(d.points):d.points;
   const path=points?newWallPath(crypto.randomUUID(),tr(kind),kind,points,d.mode==="polygon",editElevation()):null;
   if(!path){notify("invalid","ERROR");return;}
   saving=true;cancel();
   enqueue(async()=>{try{
    const current=()=>enabled()&&same(d.scene,d.room);
    const next=await writeArchitecture(current,old=>addWallPath(old,{...path,name:path.name+" "+(old.paths.length+1)}));
    if(current())notify(next?"saved":"invalid",next?"SUCCESS":"ERROR");
   }catch{if(same(d.scene,d.room))notify("error","ERROR");}finally{saving=false;guides.schedule(true);}});
  };
  const mapChange=(change:(old:ArchitectureScene)=>ArchitectureScene|null)=>{
   if(saving||!enabled())return;saving=true;
   const scene=epoch,room=OBR.room.id,current=()=>enabled()&&same(scene,room);
   enqueue(async()=>{try{const next=await writeArchitecture(current,change);if(current())notify(next?"saved":"invalid",next?"SUCCESS":"ERROR");}
   catch{if(current())notify("error","ERROR");}finally{saving=false;guides.schedule(true);}});
  };
  const dragCurrent=(d:Drag)=>enabled()&&mode==="edit"&&same(d.scene,d.room);
  const startDrag=(p:WallPoint)=>{
   if(!enabled()||mode!=="edit"||!snapshot||saving||drag)return;
   const hit=closestVertex(snapshot,p,14/scale);if(!hit)return;
   const d:Drag={path:hit.path,index:hit.index,scene:epoch,room:OBR.room.id};drag=d;
   void OBR.interaction.startItemInteraction(vertex(hit.path.points[hit.index],"#ffffff")).then(([update,stop])=>{if(drag!==d||!dragCurrent(d)){stop();return;}d.update=update as Drag["update"];d.stop=stop;}).catch(console.warn);
  };
  const click=(m:Mode,p:WallPoint,alt=false)=>{
   if(!enabled()||mode!==m||saving||m==="play"||m==="edit")return false;
   if(m==="operate"){
    if(!snapshot)return false;
    if(alt){const hit=closestSegment(snapshot,p,18/scale);if(hit)mapChange(old=>cycleObstacleSight(old,hit.path));return false;}
    const control=hitOpeningControl(snapshot,p,OPENING_RADIUS);
    if(control)return false;
    return true;
   }
   if(m==="cut"||m==="cutWindow"){
    const hit=snapshot&&closestSegment(snapshot,p,18/scale,"wall");if(!hit||!hit.path.enabled||hit.t<=0||hit.t>=1){notify("cutInvalid","ERROR");return false;}
    if(!cut){cut=hit;guides.schedule();return false;}
    const first=cut;cut=null;
    if(first.path.id!==hit.path.id||first.index!==hit.index||JSON.stringify(first.path)!==JSON.stringify(hit.path)){notify("cutInvalid","ERROR");guides.schedule();return false;}
    const kind=m==="cutWindow"?"window":"door";
    if(kind==="window"&&!window.confirm(tr("windowGapConfirm"))){guides.schedule();return false;}
    const door=crypto.randomUUID(),tail=crypto.randomUUID();mapChange(old=>cutObstacleDoor(old,first.path,first.index,first.t,hit.t,door,tail,tr(kind),kind));return false;
   }
   if(draft){
    const points=appendWallPoint(draft.points,p);if(!points){notify("invalid","ERROR");return false;}
    draft.points=points;draft.hover=points[points.length-1];show(draft);
    if(m==="line"||m==="door"||m==="window"||m==="curve"&&draft.points.length===3)finish();
    return false;
   }
   const points=appendWallPoint([],p);if(!points)return false;
   const d:Draft={points,hover:points[0],mode:m,scene:epoch,room:OBR.room.id};draft=d;
   void OBR.interaction.startItemInteraction(guide([points[0],{x:points[0].x+.1,y:points[0].y}],false,color({kind:m==="door"||m==="window"?m:"wall",enabled:true,open:false,locked:false}))).then(([update,stop])=>{
    if(draft!==d||!valid(d)){stop();return;}d.update=update as Draft["update"];d.stop=stop;show(d);
   }).catch(error=>console.warn("[TGM architecture preview]",error));
   return false;
  };
  const doubleClick=(m:Mode,p:WallPoint)=>{
   if(!enabled()||mode!==m||!(m==="operate"||m==="play"))return true;
   const hit=snapshot&&hitOpeningControl(snapshot,p,OPENING_RADIUS);if(!hit)return true;
   if(hit.path.locked)notify("doorLocked");else mapChange(old=>toggleObstacleDoor(old,hit.path));return false;
  };
  const snapPoint=async(p:WallPoint,free:boolean,points:readonly WallPoint[]=[],moving?:{id:string;index:number})=>{
   if(free)return p;
   const target=architectureSnapTarget(snapshot,p,12/scale,points,moving);if(target)return target;
   // Preserve the host grid type, alignment and user snapping sensitivity.
   try{return await OBR.scene.grid.snapPosition(p,undefined,true,false);}catch{return p;}
  };
  let input=Promise.resolve(),inputRevision=0,hoverBusy=false;
  type Hover={point:WallPoint;free:boolean;scene:number;room:string;revision:number;draft:Draft|null;drag:Drag|null};
  let hover:Hover|null=null;
  const pumpHover=async()=>{
   if(hoverBusy)return;hoverBusy=true;
   try{while(hover){const h=hover;hover=null;const point=await snapPoint(h.point,h.free,h.draft?.points??[],h.drag?{id:h.drag.path.id,index:h.drag.index}:undefined);
    if(h.revision!==inputRevision||!same(h.scene,h.room)||!enabled()||hover)continue;
    if(h.draft&&draft===h.draft&&valid(h.draft)){h.draft.hover=point;show(h.draft);}
    if(h.drag&&drag===h.drag&&dragCurrent(h.drag))h.drag.update?.(item=>{item.position=point;});
   }}finally{hoverBusy=false;}
  };
  const scheduleHover=(point:WallPoint,free:boolean)=>{hover={point:{...point},free,scene:epoch,room:OBR.room.id,revision:inputRevision,draft,drag};void pumpHover();};
  const snappedClick=(m:Mode,p:WallPoint,free:boolean)=>{
   const scene=epoch,room=OBR.room.id,revision=inputRevision;
   input=input.catch(()=>undefined).then(async()=>{if(!enabled()||mode!==m||!same(scene,room)||revision!==inputRevision)return;
    const point=await snapPoint(p,free,draft?.points??[]);if(enabled()&&mode===m&&same(scene,room)&&revision===inputRevision)click(m,point);
   }).catch(console.warn);return false;
  };
  const remove=async()=>{cancel();mode=undefined;guides.schedule(true);for(const m of modes)await OBR.tool.removeMode(TOOL+"/"+m).catch(()=>undefined);await OBR.tool.remove(TOOL).catch(()=>undefined);};
  const refresh=()=>enqueue(async()=>{
   const wanted=enabled()?readPreferences().language:"off";if(wanted===registered)return;
   await remove();registered="";
   if(wanted==="off"){registered=wanted;return;}
   const icon=new URL("environment-wall.svg",window.location.href).href;
   try{
    await OBR.tool.create({id:TOOL,icons:[{icon,label:tr("tool"),filter:{roles:["GM"]}}],disabled:{roles:["PLAYER"]},defaultMode:TOOL+"/line"});
    for(const m of modes)await OBR.tool.createMode({id:TOOL+"/"+m,icons:[{icon:new URL("environment-wall-"+m+".svg",window.location.href).href,label:tr(m),filter:{activeTools:[TOOL],roles:["GM"]}}],cursors:[{cursor:m==="play"?"default":"crosshair"}],
     onActivate(){inputRevision++;cancel();snapshot=null;mode=m;guides.schedule(true);if(enabled()&&m!=="play")notify(m==="line"||m==="door"||m==="window"?"twoClicks":m==="curve"?"curveHelp":m==="edit"?"editHelp":m==="cut"?"cutHelp":m==="cutWindow"?"cutWindowHelp":m==="operate"?"operateHelp":"pathHelp");},
     onDeactivate(){inputRevision++;cancel();mode=undefined;guides.schedule(true);},
     onToolClick(_,event){if(m==="play"){return !snapshot||!hitOpeningControl(snapshot,event.pointerPosition,OPENING_RADIUS);}if(m==="operate"||m==="cut"||m==="cutWindow"||m==="edit")return click(m,event.pointerPosition,event.altKey);return snappedClick(m,{...event.pointerPosition},event.ctrlKey||event.metaKey);},
     onToolDoubleClick(_,event){return doubleClick(m,event.pointerPosition);},
     onToolMove(_,event){if(draft&&valid(draft)){scheduleHover(event.pointerPosition,event.ctrlKey||event.metaKey);}else if(!drag&&Date.now()-lastZoom>500){lastZoom=Date.now();void OBR.viewport.getScale().then(v=>{if(mode===m&&Math.abs(v-scale)/scale>.15)guides.schedule();}).catch(()=>undefined);}},
     onToolDragStart(_,event){if(m==="edit")startDrag(event.pointerPosition);},
     onToolDragMove(_,event){if(drag&&dragCurrent(drag))scheduleHover(event.pointerPosition,event.ctrlKey||event.metaKey);},
     onToolDragEnd(_,event){const d=drag;cancelDrag();inputRevision++;if(!d||!dragCurrent(d))return;const revision=inputRevision;void snapPoint({...event.pointerPosition},event.ctrlKey||event.metaKey,[],{id:d.path.id,index:d.index}).then(point=>{if(!dragCurrent(d)||revision!==inputRevision)return;const next=moveObstacleVertex(d.path,d.index,point);if(next)mapChange(old=>replaceObstacle(old,d.path,[next]));else{notify("invalid","ERROR");guides.schedule();}});},
     onToolDragCancel(){inputRevision++;cancelDrag();guides.schedule();},
     onKeyDown(_,event){if(event.repeat)return;const key=event.key.toLowerCase();if(key==="escape"){inputRevision++;cancel();guides.schedule();}else if(key==="enter"&&(m==="path"||m==="polygon")){const revision=inputRevision;void input.then(()=>{if(revision===inputRevision&&mode===m)finish();});}else if(key==="backspace"&&draft){if(draft.points.length>1){draft.points.pop();draft.hover=draft.points[draft.points.length-1];show(draft);}else cancel();}}
    });
    registered=wanted;
   }catch(error){await remove();throw error;}
  });
  OBR.tool.onToolChange(id=>{if(id!==TOOL){inputRevision++;cancel();mode=undefined;guides.schedule(true);}});
  subscribeSceneReady(()=>{epoch++;inputRevision++;cancel();snapshot=null;openingButtons.clear();selectionSeen="";mode=undefined;seen="";guides.schedule(true);});
  subscribeSceneMetadata(meta=>{const next=JSON.stringify(meta[ARCHITECTURE_KEY]??null);if(next!==seen){seen=next;snapshot=null;guides.schedule();}});
  subscribePlayerChange(player=>{
   if(role!==player.role){role=player.role;epoch++;cancel();mode=undefined;openingButtons.clear();guides.schedule(true);refresh();}
   const ids=player.selection??[],key=JSON.stringify(ids);if(key===selectionSeen)return;selectionSeen=key;
   if(!enabled()||mode!==undefined||openingBusy||saving||ids.length!==1||!snapshot)return;
   const button=openingButtons.get(ids[0]);if(!button)return;
   const path=openingButtonPath(snapshot,button,editElevation());if(!path)return;
   const scene=epoch,room=OBR.room.id;openingBusy=true;
   // Native Move reports selection rather than a pointer callback. Deselect
   // just our local button so the next click can toggle it again.
   void (async()=>{try{
    await OBR.player.deselect([button.id]);
    if(!enabled()||!same(scene,room)||mode!==undefined||saving)return;
    if(path.locked)notify("doorLocked");else mapChange(old=>toggleObstacleDoor(old,path));
   }catch{if(same(scene,room))notify("error","ERROR");}finally{openingBusy=false;}})();
  });
  void OBR.player.getRole().then(next=>{if(role===undefined){role=next;refresh();guides.schedule(true);}}).catch(console.warn);
  window.addEventListener("storage",e=>{if(e.key===architectureElevationKey(OBR.room.id)||e.key===null){inputRevision++;cancel();snapshot=null;guides.schedule(true);}if(e.key===null||e.key===STORAGE_KEYS.PREFERENCES){if(!enabled()){cancel();mode=undefined;}refresh();guides.schedule(true);}});
  refresh();guides.schedule(true);
 });
}
