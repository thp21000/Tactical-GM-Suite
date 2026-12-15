import OBR,{buildShape,buildCurve,type Item} from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribePlayerChange,subscribeSceneReady,subscribeSceneMetadata} from "../../core/obr/sdkEvents";
import {translate} from "../../i18n/translate";
import {createZone,makeDragShape,makePolygon,MAX_VERTICES,ZONE_SCENE_KEY,LOCAL_ZONE_OUTLINES,parseZones,type ZonePoint,type ZoneShape} from "./zoneModel";
import {writeZones} from "./zoneSceneService";
const TOOL="fr.quentin.tactical-gm-suite/environment/zoneTool",OUTLINE=TOOL+"/outline";
const modes=["rect","circle","poly"] as const;
type Mode=typeof modes[number];
let initialized=false;
export function setupEnvironmentZoneTool(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  const enabled=()=>readPreferences().moduleStates[MODULE_IDS.ENVIRONMENT]===true;
  const tr=(key:string)=>translate(readPreferences().language,"environment.zones."+key);
  const notify=(key:string,variant:"INFO"|"ERROR"|"SUCCESS"="INFO")=>void OBR.notification.show(tr(key),variant).catch(()=>undefined);
  let epoch=0,role:string|undefined,queue=Promise.resolve(),registered="",outlineSignature="",outlineTicket=0;
  let drawing:{mode:Mode;points:ZonePoint[];epoch:number;room:string;update?:(fn:(item:Item)=>void)=>void;stop?:()=>void}|null=null;
  const cancel=()=>{const old=drawing;drawing=null;old?.stop?.();};
  const valid=(scene:number,room:string)=>enabled()&&role==="GM"&&scene===epoch&&room===OBR.room.id;
  const enqueue=(work:()=>Promise<void>)=>{queue=queue.catch(()=>undefined).then(work).catch(error=>console.warn("[TGM zones]",error));};
  const preview=(d:NonNullable<typeof drawing>)=>{
   const a=d.points[0];
   return (d.mode==="poly"?buildCurve().points([{x:0,y:0}]).position(a).tension(0).closed(false):buildShape().shapeType(d.mode==="rect"?"RECTANGLE":"CIRCLE").width(0).height(0).position(a)).fillColor("#3994d8").fillOpacity(.16).strokeColor("#3994d8").strokeOpacity(.9).strokeWidth(3).layer("CONTROL").locked(true).disableHit(true).build();
  };
  const updatePreview=(d:NonNullable<typeof drawing>,p:ZonePoint)=>{
   d.update?.(item=>{
    const draft=item as Item&{width?:number;height?:number;points?:ZonePoint[];closed?:boolean};
    const a=d.points[0];
    if(d.mode==="rect"){draft.position={x:Math.min(a.x,p.x),y:Math.min(a.y,p.y)};draft.width=Math.abs(a.x-p.x);draft.height=Math.abs(a.y-p.y);}
    else if(d.mode==="circle"){draft.width=draft.height=2*Math.hypot(p.x-a.x,p.y-a.y);}
    else {draft.points=[...d.points,p].map(q=>({x:q.x-a.x,y:q.y-a.y}));draft.closed=d.points.length>=2;}
   });
  };
  const start=(mode:Mode,p:ZonePoint)=>{
   cancel();if(!valid(epoch,OBR.room.id))return;
   const d:NonNullable<typeof drawing>={mode,points:[p],epoch,room:OBR.room.id};drawing=d;
   void OBR.interaction.startItemInteraction(preview(d)).then(([update,stop])=>{
    if(drawing!==d||!valid(d.epoch,d.room)){stop();return;}
    d.update=update as typeof d.update;d.stop=stop;
   }).catch(error=>console.warn("[TGM zone preview]",error));
  };
  const finish=(shape:ZoneShape|null)=>{
   const d=drawing;cancel();if(!d||!valid(d.epoch,d.room))return;
   if(!shape){notify("failed","ERROR");return;}
   enqueue(async()=>{
    try{
     const current=()=>valid(d.epoch,d.room);
     if(!current())return;
     const next=await writeZones(current,old=>createZone(old,crypto.randomUUID(),tr("defaultName")+" "+(old.zones.length+1),shape));
     if(current())notify(next?"created":"failed",next?"SUCCESS":"ERROR");
    }catch(error){console.warn("[TGM zone save]",error);if(valid(d.epoch,d.room))notify("failed","ERROR");}
   });
  };
  const outline=()=>{
   const ticket=++outlineTicket;
   enqueue(async()=>{
    const scene=epoch,room=OBR.room.id,current=()=>scene===epoch&&room===OBR.room.id&&ticket===outlineTicket;
    if(!current()||!await OBR.scene.isReady()||!current())return;
    const meta=await OBR.scene.getMetadata();if(!current())return;
    const wanted=enabled()&&role==="GM"&&localStorage.getItem(LOCAL_ZONE_OUTLINES)==="1"?parseZones(meta[ZONE_SCENE_KEY]).zones:[];
    const signature=JSON.stringify([scene,room,wanted]);if(signature===outlineSignature)return;
    const items=await OBR.scene.local.getItems(i=>i.metadata[OUTLINE]===true);if(!current())return;
    outlineSignature="";
    if(items.length)await OBR.scene.local.deleteItems(items.map(i=>i.id));
    if(!current())return;
    const add=wanted.map(z=>{
     const s=z.shape;
     const b=s.k==="poly"?buildCurve().position({x:s.p[0],y:s.p[1]}).points(Array.from({length:s.p.length/2},(_,i)=>({x:s.p[2*i]-s.p[0],y:s.p[2*i+1]-s.p[1]}))).closed(true).tension(0):buildShape().shapeType(s.k==="rect"?"RECTANGLE":"CIRCLE").position({x:s.x,y:s.y}).width(s.k==="rect"?s.w:s.r*2).height(s.k==="rect"?s.h:s.r*2);
     return b.fillOpacity(0).strokeColor(z.enabled?"#3994d8":"#8a8a8a").strokeOpacity(.9).strokeWidth(3).strokeDash([8,5]).layer("CONTROL").locked(true).disableHit(true).metadata({[OUTLINE]:true}).build();
    });
    if(add.length)await OBR.scene.local.addItems(add);
    if(current())outlineSignature=signature;
   });
  };
  const remove=async()=>{for(const mode of modes)await OBR.tool.removeMode(TOOL+"/"+mode).catch(()=>undefined);await OBR.tool.remove(TOOL).catch(()=>undefined);};
  const refresh=()=>{
   cancel();outline();
   enqueue(async()=>{
    const signature=enabled()&&role==="GM"?readPreferences().language:"off";if(signature===registered)return;
    await remove();registered="";
    if(signature==="off"){registered=signature;return;}
    const icon=(name:string)=>new URL("environment-zone-"+name+".svg",window.location.href).href;
    try{
     await OBR.tool.create({id:TOOL,icons:[{icon:icon("rect"),label:tr("tool"),filter:{roles:["GM"]}}],disabled:{roles:["PLAYER"]},defaultMode:TOOL+"/rect"});
     for(const mode of modes){
      await OBR.tool.createMode({id:TOOL+"/"+mode,icons:[{icon:icon(mode),label:tr(mode),filter:{activeTools:[TOOL],roles:["GM"]}}],cursors:[{cursor:"crosshair"}],
       onActivate(){if(enabled()&&role==="GM")notify(mode==="poly"?"polygonHelp":"drag");},
       onDeactivate:cancel,
       onToolDragStart(_,event){if(mode!=="poly")start(mode,event.pointerPosition);},
       onToolDragMove(_,event){if(drawing?.mode===mode&&mode!=="poly")updatePreview(drawing,event.pointerPosition);},
       onToolDragEnd(_,event){if(drawing?.mode===mode&&mode!=="poly")finish(makeDragShape(mode,drawing.points[0],event.pointerPosition));},
       onToolDragCancel:cancel,
       onToolClick(_,event){
        if(mode!=="poly"||!valid(epoch,OBR.room.id))return false;
        if(drawing?.mode!=="poly")start(mode,event.pointerPosition);
        else if(drawing.points.length<MAX_VERTICES){drawing.points.push(event.pointerPosition);updatePreview(drawing,event.pointerPosition);}
        return false;
       },
       onToolMove(_,event){if(mode==="poly"&&drawing?.mode==="poly")updatePreview(drawing,event.pointerPosition);},
       onKeyDown(_,event){
        if(event.repeat||!drawing||drawing.mode!==mode)return;
        if(event.key==="Escape"){cancel();notify("cancelled");}
        else if(mode==="poly"&&event.key==="Enter")finish(makePolygon(drawing.points));
        else if(mode==="poly"&&event.key==="Backspace"&&drawing.points.length>1){drawing.points.pop();updatePreview(drawing,drawing.points[drawing.points.length-1]);}
       }
      });
     }
     registered=signature;
    }catch(error){await remove();throw error;}
   });
  };
  subscribeSceneReady(()=>{epoch++;cancel();outlineSignature="";outline();});
  let seen="";
  subscribeSceneMetadata(meta=>{const sig=JSON.stringify(meta[ZONE_SCENE_KEY]??null);if(sig!==seen){seen=sig;outline();}});
  subscribePlayerChange(player=>{if(role!==player.role){role=player.role;epoch++;refresh();}});
  void OBR.player.getRole().then(next=>{if(role===undefined){role=next;refresh();}}).catch(console.warn);
  window.addEventListener("storage",event=>{if(event.key===LOCAL_ZONE_OUTLINES)outline();else if(event.key===STORAGE_KEYS.PREFERENCES||event.key===null)refresh();});
  refresh();
 });
}
