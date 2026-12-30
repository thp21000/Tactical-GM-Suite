import OBR,{buildShape,isShape,type Item} from "@owlbear-rodeo/sdk";
import {subscribeSceneMetadata,subscribeSceneReady,subscribeSceneItems,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {LIGHT_SCENE_KEY,parseLightRecord,emptyLights} from "./lightModel";
import {writeLights,isSupportedLightShape} from "./lightSceneService";
import {planLightSwitches,toggleLightSwitch} from "./lightSwitchModel";
import {LIGHT_CONTROL,LIGHT_CONTROL_BASE,LIGHT_CONTROL_POS,LIGHT_CONTROL_ON,lightControlOwned,controlMove,anchorSignature} from "./lightNativeControlModel";
import {createRenderQueue} from "./environmentRenderQueue";
import {readPreferences} from "../../core/storage/preferences";
import {translate} from "../../i18n/translate";
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export function createNativeLightControls(enabled:()=>boolean,notify:(key:string,variant?:"INFO"|"ERROR"|"SUCCESS")=>void){
 let epoch=0,sceneSeen="",itemSeen="",registered="",menus=Promise.resolve();
 const scope=()=>{const e=epoch,room=OBR.room.id;return ()=>e===epoch&&room===OBR.room.id;};
 const queue=createRenderQueue(async valid=>{
  const guard=scope(),current=()=>guard()&&valid();
  if(!current()||!await OBR.scene.isReady()||await OBR.player.getRole()!=="GM"||!current())return;
  const [meta,items,dpi]=await Promise.all([OBR.scene.getMetadata(),OBR.scene.items.getItems(),OBR.scene.grid.getDpi()]);
  if(!current())return;
  const raw=meta[LIGHT_SCENE_KEY],state=raw==null?emptyLights():parseLightRecord(raw);
  if(!state)return;
  const proxies=items.filter(lightControlOwned);
  if(enabled()){
   // Only accept drags from unchanged source anchors. Metadata writes are
   // serialized; a newer edit never gets replaced by a stale proxy.
   const moves=new Map<string,ReturnType<typeof controlMove>>();
   for(const proxy of proxies){const next=controlMove(state,proxy);if(next&&!moves.has(next.id))moves.set(next.id,next);}
   if(moves.size){
    const saved=await writeLights(()=>current()&&enabled(),old=>{
     const fresh=new Map<string,NonNullable<ReturnType<typeof controlMove>>>();
     for(const proxy of proxies){const next=controlMove(old,proxy);if(next&&!fresh.has(next.id))fresh.set(next.id,next);}
     return fresh.size?{...old,lights:old.lights.map(l=>fresh.get(l.id)??l)}:null;
    });
    if(!current())return;
    if(saved){queue.schedule();return;}
    notify("handleConflict","ERROR");
   }
  }
  const sources=new Map(state.lights.map(l=>[l.id,l]));
  const plans=enabled()?planLightSwitches(state,items.filter(i=>isSupportedTacticalTokenItem(i)||isSupportedLightShape(i)),dpi).filter(p=>sources.get(p.id)?.anchor.kind!=="shape"):[];
  const wanted=new Map(plans.map(p=>[p.id,p])),kept=new Set<string>(),remove:string[]=[],updates=new Map<string,typeof plans[number]>();
  for(const item of proxies){
   const id=String(item.metadata[LIGHT_CONTROL]),plan=wanted.get(id);
   if(!plan||kept.has(id)){if(!items.some(child=>child.attachedTo===item.id))remove.push(item.id);continue;}
   kept.add(id);
   const l=sources.get(id)!;
   if(!same(item.position,plan.position)||item.metadata[LIGHT_CONTROL_BASE]!==anchorSignature(l)||!same(item.metadata[LIGHT_CONTROL_POS],plan.position)||item.metadata[LIGHT_CONTROL_ON]!==l.enabled||item.visible||item.locked||item.disableHit||item.name!==l.name||item.attachedTo||!isShape(item)||item.width!==plan.radius*2||item.height!==plan.radius*2||item.scale.x!==1||item.scale.y!==1||item.rotation!==0)updates.set(item.id,plan);
  }
  if(remove.length)await OBR.scene.items.deleteItems(remove);
  if(!current())return;
  if(updates.size)await OBR.scene.items.updateItems(i=>updates.has(i.id),drafts=>{
   for(const i of drafts){const p=updates.get(i.id);if(!p||!isShape(i)||!lightControlOwned(i)||!current())continue;const l=sources.get(p.id)!;i.position=p.position;i.name=l.name;i.visible=false;i.locked=false;i.disableHit=false;i.width=p.radius*2;i.height=p.radius*2;i.scale={x:1,y:1};i.rotation=0;delete i.attachedTo;i.metadata[LIGHT_CONTROL_BASE]=anchorSignature(l);i.metadata[LIGHT_CONTROL_POS]=p.position;i.metadata[LIGHT_CONTROL_ON]=l.enabled;}
  });
  if(!current()||!enabled())return;
  const add=plans.filter(p=>!kept.has(p.id)).map(p=>buildShape().shapeType("CIRCLE").width(p.radius*2).height(p.radius*2).position(p.position).name(sources.get(p.id)!.name).fillColor("#777777").fillOpacity(.15).strokeOpacity(0).layer("POINTER").visible(false).locked(false).disableHit(false).metadata({[LIGHT_CONTROL]:p.id,[LIGHT_CONTROL_BASE]:anchorSignature(sources.get(p.id)!),[LIGHT_CONTROL_POS]:p.position,[LIGHT_CONTROL_ON]:p.enabled}).build());
  if(add.length&&await OBR.player.getRole()==="GM"&&current()&&enabled())await OBR.scene.items.addItems(add);
 },error=>{console.warn("[TGM native light controls]",error);notify("error","ERROR");},120);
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
 const refresh=(hard=false)=>{queue.schedule(hard);refreshMenus();};
 subscribeSceneReady(()=>{epoch++;sceneSeen=itemSeen="";queue.invalidate();refresh(true);});
 subscribeSceneMetadata(meta=>{const key=JSON.stringify(meta[LIGHT_SCENE_KEY]);if(key!==sceneSeen){sceneSeen=key;queue.schedule();}});
 subscribeSceneItems(items=>{const key=JSON.stringify(items.filter(i=>lightControlOwned(i)||isSupportedTacticalTokenItem(i)||isSupportedLightShape(i)).map(i=>[i.id,i.position,i.rotation,i.visible,lightControlOwned(i)?i.metadata:null]));if(key!==itemSeen){itemSeen=key;queue.schedule();}});
 subscribePlayerChange(()=>refresh());OBR.scene.grid.onChange(()=>refresh());
 refresh();return {refresh};
}
