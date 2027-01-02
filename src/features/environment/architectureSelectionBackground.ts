import OBR,{buildCurve,isCurve,type Item} from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribeSceneItems,subscribeSceneMetadata,subscribeSceneReady,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {translate} from "../../i18n/translate";
import {ARCHITECTURE_KEY,parseArchitecture} from "./architectureModel";
import {writeArchitecture} from "./architectureService";
import {createRenderQueue} from "./environmentRenderQueue";
import {createNativeDeleteTracker} from "./nativeDeleteTracker";
import {ARCHITECTURE_SELECT,ARCHITECTURE_SELECT_KIND,ARCHITECTURE_SELECT_STATE,ARCHITECTURE_SELECT_SIGHT,ARCHITECTURE_SELECT_COLLISION,ARCHITECTURE_SELECT_CONVERTIBLE,architectureSelectionOwned,architectureSelectionPlans,architectureLineStyle,applyArchitectureCommand,selectedArchitecturePath,selectionPlanKey,selectionItemKey,selectionElevation,type ArchitectureSelectionPlan,type ArchitectureCommand} from "./architectureSelectionModel";
// Frequent actions first, then vision, passage, conversion and deletion.
const commands:ArchitectureCommand[]=["toggleOpen","toggleLock","toggleSight","toggleSide","reverseSide","toggleCollision","toggleDoor","toggleWindow","delete"];
const retired:ArchitectureCommand[]=["both","forward","reverse","none","toggleEnabled","door","window","wall"];
const menuId=(command:ArchitectureCommand)=>ARCHITECTURE_SELECT+"/menu/"+command;
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
function buildProxy(p:ArchitectureSelectionPlan){
 const color=architectureLineStyle(p.path,false).color;
 // Hidden shared authoring handles, like native hidden GM objects. They are
 // never fog walls or light sources. Canonical geometry stays in scene metadata.
 const item=buildCurve().points(p.points).closed(p.path.closed).tension(0).fillOpacity(0).strokeColor(color).strokeOpacity(.25).strokeWidth(5).strokeDash(architectureLineStyle(p.path,false).dash);
 return item.position(p.position).name(p.path.name).layer("POINTER").visible(false).locked(true).disableHit(false).zIndex(selectionElevation(p)).disableAutoZIndex(true).metadata(p.metadata).build();
}
function matches(i:Item,p:ArchitectureSelectionPlan){
 if(i.layer!=="POINTER"||i.visible!==false||!i.locked||i.disableHit||i.name!==p.path.name||i.rotation!==0||i.scale.x!==1||i.scale.y!==1||!same(i.position,p.position)||i.zIndex!==selectionElevation(p)||!Object.entries(p.metadata).every(([k,v])=>i.metadata[k]===v))return false;
 const color=architectureLineStyle(p.path,false).color;
 return isCurve(i)&&same(i.points,p.points)&&(i.style.closed??false)===p.path.closed&&i.style.strokeColor===color&&i.style.strokeWidth===5&&i.style.strokeOpacity===.25&&i.style.fillOpacity===0&&same(i.style.strokeDash??[],architectureLineStyle(p.path,false).dash);
}
export function setupArchitectureSelection(){
 let role="",epoch=0,registered="",menus=Promise.resolve(),seen="",itemSeen="";
 const deletion=createNativeDeleteTracker<Item>();
 const enabled=()=>role==="GM"&&readPreferences().moduleStates[MODULE_IDS.VISION]===true;
 const tr=(key:string)=>translate(readPreferences().language,"environment.architecture."+key);
 const queue=createRenderQueue(async valid=>{
  const scene=epoch,room=OBR.room.id,current=()=>valid()&&scene===epoch&&room===OBR.room.id&&role==="GM";
  if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current())return;
  const [meta,items]=await Promise.all([OBR.scene.getMetadata(),OBR.scene.items.getItems(architectureSelectionOwned)]);
  if(!current())return;
  let state=parseArchitecture(meta[ARCHITECTURE_KEY]);
  if(!state)return; // Never replace valid scene geometry from malformed data.
  if(!enabled())deletion.clear();
  else{
   const missing=deletion.missing(new Set(items.map(i=>i.id))).filter(i=>!items.some(j=>selectionItemKey(j)===selectionItemKey(i)));
   if(missing.length){
    const guard=()=>current()&&enabled();
    const saved=await writeArchitecture(guard,old=>{
     const paths=new Set(missing.flatMap(i=>{const p=selectedArchitecturePath(old,i);return p?[p.id]:[];}));
     return paths.size?{...old,paths:old.paths.filter(p=>!paths.has(p.id))}:null;
    });
    if(!guard())return;
    if(saved){state=saved;await OBR.notification.show(tr("saved"),"SUCCESS").catch(()=>undefined);}
    else{queue.schedule();return;}
   }
  }
  const plans=enabled()?architectureSelectionPlans(state):[],available=new Map(plans.map(p=>[selectionPlanKey(p),p])),kept=new Set<string>(),remove:string[]=[],verified: [string,Item][]=[];
  for(const item of items){
   const key=selectionItemKey(item),plan=available.get(key);
   if(plan&&!kept.has(key)&&matches(item,plan)){kept.add(key);verified.push([item.id,item]);continue;}
   // Re-hide accidentally unhidden copies before deleting them.
   remove.push(item.id);
  }
  deletion.remember(verified);
  if(remove.length){deletion.forget(remove);await OBR.scene.items.deleteItems(remove);if(!current())return;}
  const add=plans.filter(p=>!kept.has(selectionPlanKey(p))).map(buildProxy);
  if(add.length&&enabled()&&await OBR.player.getRole()==="GM"&&current())await OBR.scene.items.addItems(add);
 },error=>console.warn("[TGM architecture selection]",error),120);
 const refreshMenus=()=>{
  menus=menus.catch(()=>undefined).then(async()=>{
   const wanted=enabled()?readPreferences().language:"off";if(wanted===registered)return;
   for(const command of [...commands,...retired])await OBR.contextMenu.remove(menuId(command)).catch(()=>undefined);
   registered="";
   if(wanted==="off"){registered=wanted;return;}
   for(const command of commands){
    type MenuKeyFilter={key:string|string[];value:string|boolean;operator?:"=="|"!="};
    const base:MenuKeyFilter[]=[{key:["metadata",ARCHITECTURE_SELECT],value:true},{key:"visible",value:false}];
    const eq=(key:string,value:string|boolean):MenuKeyFilter=>({key:["metadata",key],value});
    const kind=(value:string)=>eq(ARCHITECTURE_SELECT_KIND,value),sight=(value:string)=>eq(ARCHITECTURE_SELECT_SIGHT,value),state=(value:string)=>eq(ARCHITECTURE_SELECT_STATE,value);
    const opening=(k:string)=>[...base,kind(k)];
    const icon=(label:string,filters:MenuKeyFilter[],file="environment-wall-sight.svg")=>({icon:new URL(file,window.location.href).href,label:tr(label),filter:{min:1,max:1,roles:["GM" as const],every:filters}});
    const oneSide=["forward","reverse"].map(s=>[...base,sight(s)]);
    const icons=command==="toggleSight"?[icon("context.enableSight",[...base,sight("none")]),...["both","forward","reverse"].map(s=>icon("context.disableSight",[...base,sight(s)]))]
     :command==="toggleSide"?[icon("context.oneSided",[...base,sight("both")]),...oneSide.map(f=>icon("context.twoSided",f))]
     :command==="reverseSide"?oneSide.map(f=>icon("context.reverseSide",f))
     :command==="toggleCollision"?[icon("context.passable",[...base,eq(ARCHITECTURE_SELECT_COLLISION,true)],"environment-wall-passage.svg"),icon("context.blockPassage",[...base,eq(ARCHITECTURE_SELECT_COLLISION,false)],"environment-wall-passage.svg")]
     :command==="toggleWindow"||command==="toggleDoor"?(()=>{const k=command==="toggleWindow"?"window":"door",file="environment-wall-"+k+".svg";return [icon("context.enable."+k,[...base,kind("wall"),eq(ARCHITECTURE_SELECT_CONVERTIBLE,true)],file),icon("context.disable."+k,[...base,kind(k)],file)];})()
     :command==="toggleOpen"?["door","window"].flatMap(k=>[icon("context.close."+k,[...opening(k),state("open")],"environment-wall-"+k+".svg"),icon("context.open."+k,[...opening(k),state("closed")],"environment-wall-"+k+".svg")])
     :command==="toggleLock"?["door","window"].flatMap(k=>[icon("context.unlock."+k,[...opening(k),state("locked")],"environment-wall-unlock.svg"),icon("context.lock."+k,[...opening(k),state("closed")],"environment-wall-lock.svg")])
     :[icon("context.delete",base,"environment-wall-delete.svg")];
    await OBR.contextMenu.create({id:menuId(command),icons,onClick:async context=>{
     const scene=epoch,room=OBR.room.id,current=()=>enabled()&&scene===epoch&&room===OBR.room.id;
     try{
      if(context.items.length!==1||!current()||await OBR.player.getRole()!=="GM"||!current())return;
      const [item]=await OBR.scene.items.getItems([context.items[0].id]);
      if(!item||!current())return;
      if(command==="delete"&&!window.confirm(tr("confirmDelete")))return;
      const next=await writeArchitecture(current,old=>{
       const path=selectedArchitecturePath(old,item);return path?applyArchitectureCommand(old,path,command):null;
      });
      if(current())await OBR.notification.show(tr(next?"saved":"invalid"),next?"SUCCESS":"ERROR");
     }catch{if(current())await OBR.notification.show(tr("error"),"ERROR").catch(()=>undefined);}
    }});
   }
   registered=wanted;
  }).catch(error=>console.warn("[TGM architecture menus]",error));
 };
 subscribeSceneReady(()=>{deletion.clear();epoch++;seen=itemSeen="";queue.invalidate();queue.schedule(true);});
 subscribeSceneMetadata(meta=>{const key=JSON.stringify(meta[ARCHITECTURE_KEY]);if(key!==seen){seen=key;queue.schedule();}});
 subscribeSceneItems(items=>{
  const key=JSON.stringify(items.filter(architectureSelectionOwned));
  if(key!==itemSeen){itemSeen=key;queue.schedule();}
 });
 subscribePlayerChange(player=>{if(role!==player.role){deletion.clear();role=player.role;epoch++;queue.invalidate();queue.schedule(true);refreshMenus();}if(enabled())deletion.select(player.selection??[]);else deletion.clear();});
 void OBR.player.getRole().then(r=>{if(!role){role=r;queue.schedule(true);refreshMenus();}}).catch(console.warn);
 window.addEventListener("storage",e=>{if(e.key===null||e.key===STORAGE_KEYS.PREFERENCES){if(!enabled())deletion.clear();queue.schedule(true);refreshMenus();}});
}
