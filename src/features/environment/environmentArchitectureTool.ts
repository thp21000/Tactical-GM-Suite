import OBR,{buildCurve,type Item} from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribePlayerChange,subscribeSceneReady,subscribeSceneMetadata} from "../../core/obr/sdkEvents";
import {translate} from "../../i18n/translate";
import {ARCHITECTURE_TOOL as TOOL,ARCHITECTURE_KEY,ARCHITECTURE_GUIDE,architectureGuideOwned,appendWallPoint,newWallPath,addWallPath,parseArchitecture,type WallPoint,type WallKind,type WallPath} from "./architectureModel";
import {writeArchitecture} from "./architectureService";
import {createRenderQueue} from "./environmentRenderQueue";
const modes=["line","path","polygon","door","window","play"] as const;
type Mode=typeof modes[number];
let initialized=false;
const color=(p:Pick<WallPath,"kind"|"enabled"|"open">)=>!p.enabled?"#85858a":p.open?"#65d6a5":p.kind==="door"?"#f3b35f":p.kind==="window"?"#78d8ef":"#b9a2ff";
function guide(points:WallPoint[],closed:boolean,stroke:string,owned=false){
 const a=points[0];
 return buildCurve().position(a).points(points.map(p=>({x:p.x-a.x,y:p.y-a.y}))).closed(closed).tension(0).fillOpacity(0).strokeColor(stroke).strokeOpacity(.95).strokeWidth(4).layer("CONTROL").locked(true).disableHit(true).metadata(owned?{[ARCHITECTURE_GUIDE]:true}:{}).build();
}
export function setupEnvironmentArchitectureTool(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  let epoch=0,role:string|undefined,mode:Mode|undefined,registered="",serial=Promise.resolve(),seen="";
  type Draft={points:WallPoint[];hover:WallPoint;mode:Mode;scene:number;room:string;update?:(fn:(item:Item)=>void)=>void;stop?:()=>void};
  let draft:Draft|null=null,saving=false;
  const enabled=()=>role==="GM"&&readPreferences().moduleStates[MODULE_IDS.ENVIRONMENT]===true;
  const tr=(key:string)=>translate(readPreferences().language,"environment.architecture."+key);
  const notify=(key:string,variant:"INFO"|"ERROR"|"SUCCESS"="INFO")=>void OBR.notification.show(tr(key),variant).catch(()=>undefined);
  const same=(scene:number,room:string)=>scene===epoch&&room===OBR.room.id;
  const valid=(d:Draft)=>enabled()&&same(d.scene,d.room)&&mode===d.mode;
  const cancel=()=>{const old=draft;draft=null;old?.stop?.();};
  const enqueue=(work:()=>Promise<void>)=>{serial=serial.catch(()=>undefined).then(work).catch(error=>console.warn("[TGM architecture]",error));};
  const guides=createRenderQueue(async current=>{
   const scene=epoch,room=OBR.room.id,scope=()=>current()&&same(scene,room);
   if(!await OBR.scene.isReady()||!scope())return;
   const items=await OBR.scene.local.getItems(architectureGuideOwned);if(!scope())return;
   if(items.length)await OBR.scene.local.deleteItems(items.map(i=>i.id));if(!scope())return;
   if(!enabled()||!mode||mode==="play"||await OBR.player.getRole()!=="GM"||!scope())return;
   const meta=await OBR.scene.getMetadata();if(!scope())return;
   const state=parseArchitecture(meta[ARCHITECTURE_KEY]);if(!state)return;
   const next=state.paths.map(p=>guide(p.points,p.closed,color(p),true));
   if(next.length&&scope()&&enabled()&&await OBR.player.getRole()==="GM"&&scope())await OBR.scene.local.addItems(next);
  },error=>console.warn("[TGM architecture guides]",error),60);
  const show=(d:Draft)=>{
   const a=d.points[0],points=[...d.points,d.hover];
   d.update?.(item=>{const c=item as Item&{points:WallPoint[];closed:boolean};c.points=points.map(p=>({x:p.x-a.x,y:p.y-a.y}));c.closed=d.mode==="polygon"&&points.length>=3;});
  };
  const finish=()=>{
   const d=draft;if(!d||saving||!valid(d))return;
   const kind:WallKind=d.mode==="door"||d.mode==="window"?d.mode:"wall";
   const path=newWallPath(crypto.randomUUID(),tr(kind),kind,d.points,d.mode==="polygon");
   if(!path){notify("invalid","ERROR");return;}
   saving=true;cancel();
   enqueue(async()=>{try{
    const current=()=>enabled()&&same(d.scene,d.room);
    const next=await writeArchitecture(current,old=>addWallPath(old,{...path,name:path.name+" "+(old.paths.length+1)}));
    if(current())notify(next?"saved":"invalid",next?"SUCCESS":"ERROR");
   }catch{if(same(d.scene,d.room))notify("error","ERROR");}finally{saving=false;guides.schedule(true);}});
  };
  const click=(m:Mode,p:WallPoint)=>{
   if(!enabled()||mode!==m||saving||m==="play")return false;
   if(draft){
    const points=appendWallPoint(draft.points,p);if(!points){notify("invalid","ERROR");return false;}
    draft.points=points;draft.hover=points[points.length-1];show(draft);
    if(m==="line"||m==="door"||m==="window")finish();
    return false;
   }
   const points=appendWallPoint([],p);if(!points)return false;
   const d:Draft={points,hover:points[0],mode:m,scene:epoch,room:OBR.room.id};draft=d;
   void OBR.interaction.startItemInteraction(guide([points[0],{x:points[0].x+.1,y:points[0].y}],false,color({kind:m==="door"||m==="window"?m:"wall",enabled:true,open:false}))).then(([update,stop])=>{
    if(draft!==d||!valid(d)){stop();return;}d.update=update as Draft["update"];d.stop=stop;show(d);
   }).catch(error=>console.warn("[TGM architecture preview]",error));
   return false;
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
     onActivate(){cancel();mode=m;guides.schedule(true);if(enabled()&&m!=="play")notify(m==="line"||m==="door"||m==="window"?"twoClicks":"pathHelp");},
     onDeactivate(){cancel();mode=undefined;guides.schedule(true);},
     onToolClick(_,event){return click(m,event.pointerPosition);},
     onToolMove(_,event){if(draft&&valid(draft)){draft.hover=event.pointerPosition;show(draft);}},
     onKeyDown(_,event){if(event.repeat)return;const key=event.key.toLowerCase();if(key==="escape")cancel();else if(key==="enter"&&(m==="path"||m==="polygon"))finish();else if(key==="backspace"&&draft){if(draft.points.length>1){draft.points.pop();draft.hover=draft.points[draft.points.length-1];show(draft);}else cancel();}}
    });
    registered=wanted;
   }catch(error){await remove();throw error;}
  });
  OBR.tool.onToolChange(id=>{if(id!==TOOL){cancel();mode=undefined;guides.schedule(true);}});
  subscribeSceneReady(()=>{epoch++;cancel();mode=undefined;seen="";guides.schedule(true);});
  subscribeSceneMetadata(meta=>{const next=JSON.stringify(meta[ARCHITECTURE_KEY]??null);if(next!==seen){seen=next;guides.schedule();}});
  subscribePlayerChange(player=>{if(role!==player.role){role=player.role;epoch++;cancel();mode=undefined;guides.schedule(true);refresh();}});
  void OBR.player.getRole().then(next=>{if(role===undefined){role=next;refresh();guides.schedule(true);}}).catch(console.warn);
  window.addEventListener("storage",e=>{if(e.key===null||e.key===STORAGE_KEYS.PREFERENCES){if(!enabled()){cancel();mode=undefined;}refresh();guides.schedule(true);}});
  refresh();guides.schedule(true);
 });
}
