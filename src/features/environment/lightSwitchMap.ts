import OBR,{buildShape,buildCurve,isShape,isCurve,type Item} from "@owlbear-rodeo/sdk";
import {subscribeSceneMetadata,subscribeSceneReady,subscribeSceneItems} from "../../core/obr/sdkEvents";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {LIGHT_GLYPH_POINTS} from "./lightGraphicPresets";
import {isLightDaytime} from "./lightDayPolicy";
import {LIGHT_SCENE_KEY,parseLights,emptyLights} from "./lightModel";
import {isSupportedLightShape,writeLights} from "./lightSceneService";
import {planLightSwitches,hitLightSwitch,toggleLightSwitch,type LightSwitch} from "./lightSwitchModel";
import {controlCarrierKey} from "./lightNativeControlModel";
import {createRenderQueue,createCarrierRenderGate} from "./environmentRenderQueue";
const OWNER="fr.quentin.tactical-gm-suite/environment/localLightSwitch",KEY=OWNER+"/id";
const equalMarker=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const owned=(i:Item)=>i.metadata[OWNER]===true&&(i.type==="SHAPE"||i.type==="CURVE");
export function createLightSwitchMap(enabled:()=>boolean,notify:(key:string,variant?:"INFO"|"ERROR"|"SUCCESS")=>void){
 let epoch=0,ready=true,sceneSeen="",carrierSeen="",switches:LightSwitch[]=[],signature="",tracked=emptyLights();
 const scope=()=>{const ticket=epoch,room=OBR.room.id;return ()=>ready&&ticket===epoch&&room===OBR.room.id;};
 const queue=createRenderQueue(async valid=>{
  const same=scope(),current=()=>same()&&valid();
  if(!current()||!await OBR.scene.isReady()||!current())return;
  const role=await OBR.player.getRole();if(!current())return;
  const active=enabled()&&role==="GM";
  const [meta,items,dpi,local]=await Promise.all([OBR.scene.getMetadata(),OBR.scene.items.getItems(),OBR.scene.grid.getDpi(),OBR.scene.local.getItems(owned)]);
  if(!current())return;
  tracked=parseLights(meta[LIGHT_SCENE_KEY]);
  const next=active?planLightSwitches(tracked,items.filter(i=>isSupportedTacticalTokenItem(i)||isSupportedLightShape(i)),dpi,isLightDaytime(meta)):[];
  const sig=JSON.stringify(next);
  switches=next;
  if(sig===signature&&local.length===next.length*2&&local.every(i=>typeof i.metadata[KEY]==="string"))return;
  // Icons are local, decorative, hit-tested by the active light tool.
  // Never publish shared marker objects or reveal hidden token positions.
  const markers=next.flatMap(s=>{
   const r=s.radius,fill=s.operating==="on"?s.color:s.operating==="standby"?"#68636a":"#30343d";
   const circle=buildShape().shapeType("CIRCLE").width(r*2).height(r*2).position(s.position).fillColor(fill).fillOpacity(.95).strokeColor(s.operating==="on"?"#ffffff":s.operating==="standby"?"#e8c78c":"#9ca3af").strokeOpacity(1).strokeWidth(Math.max(1,r*.10)).layer("CONTROL").locked(true).disableHit(true).metadata({[OWNER]:true,[KEY]:"circle:"+s.id}).build();
   const points=LIGHT_GLYPH_POINTS[s.glyph].map(([x,y])=>({x:x*r,y:y*r}));
   const glyph=buildCurve().position(s.position).points(points).closed(true).tension(0).fillOpacity(0).strokeColor(s.operating==="on"?"#20242c":"#f1f5f9").strokeOpacity(1).strokeWidth(Math.max(1.5,r*.14)).layer("CONTROL").locked(true).disableHit(true).metadata({[OWNER]:true,[KEY]:"glyph:"+s.id}).build();
   return [circle,glyph];
  });
  // Update marker transforms/styles in place. In particular never remove
  // every fixed light icon merely because a different token moved.
  const kept=new Set<string>(),updates=new Map<string,Item>(),add:Item[]=[];
  for(const marker of markers){
   const item=local.find(i=>!kept.has(i.id)&&i.type===marker.type&&i.metadata[KEY]===marker.metadata[KEY]);
   if(!item){add.push(marker);continue;}
   kept.add(item.id);
   if(!equalMarker(item.position,marker.position)||isShape(item)&&isShape(marker)&&(!equalMarker(item.style,marker.style)||item.width!==marker.width||item.height!==marker.height)||isCurve(item)&&isCurve(marker)&&(!equalMarker(item.style,marker.style)||!equalMarker(item.points,marker.points)))updates.set(item.id,marker);
  }
  if(add.length&&enabled()&&current())await OBR.scene.local.addItems(add);
  if(!current())return;
  if(updates.size)await OBR.scene.local.updateItems([...updates.keys()],items=>{for(const i of items){
   const mark=updates.get(i.id);if(!mark||!owned(i)||!current())continue;
   i.position=mark.position;
   if(isShape(i)&&isShape(mark)){i.width=mark.width;i.height=mark.height;i.style=mark.style;}
   if(isCurve(i)&&isCurve(mark)){i.points=mark.points;i.style=mark.style;}
  }});
  if(!current())return;
  const remove=local.filter(i=>!kept.has(i.id)).map(i=>i.id);
  if(remove.length)await OBR.scene.local.deleteItems(remove);
  if(current())signature=sig;
 },error=>{signature="";console.warn("[TGM light switches]",error);},20);
 const refresh=(hard=false)=>{if(ready)queue.schedule(hard);};
 // The marker is decorative, not a fog source. Do not send two local
 // shape/curve mutations and four scene reads for each drag sample.
 const carrierRender=createCarrierRenderGate(refresh,220);
 subscribeSceneReady(value=>{carrierRender.reset();ready=value;epoch++;switches=[];tracked=emptyLights();signature=sceneSeen=carrierSeen="";queue.invalidate();refresh(true);});
 subscribeSceneMetadata(meta=>{const key=JSON.stringify([meta[LIGHT_SCENE_KEY],isLightDaytime(meta)]);if(key!==sceneSeen){sceneSeen=key;tracked=parseLights(meta[LIGHT_SCENE_KEY]);refresh();}});
 subscribeSceneItems(items=>{const key=controlCarrierKey(tracked,items);if(key!==carrierSeen){carrierSeen=key;carrierRender.observe(key,controlCarrierKey(tracked,items,true));}});
 OBR.scene.grid.onChange(()=>refresh(true));
 const toggle=async(point:{x:number;y:number})=>{
  const same=scope(),current=()=>same()&&enabled(),displayed=hitLightSwitch(switches,point);
  if(!displayed){notify("switchMiss");return;}
  if(!current()||await OBR.player.getRole()!=="GM"||!current())return;
  // Read current map state again so a stale marker cannot toggle a moved/deleted source.
  const [meta,items,dpi]=await Promise.all([OBR.scene.getMetadata(),OBR.scene.items.getItems(),OBR.scene.grid.getDpi()]);
  if(!current())return;
  const hit=hitLightSwitch(planLightSwitches(parseLights(meta[LIGHT_SCENE_KEY]),items.filter(i=>isSupportedTacticalTokenItem(i)||isSupportedLightShape(i)),dpi,isLightDaytime(meta)),point);
  if(!hit||hit.id!==displayed.id||hit.enabled!==displayed.enabled){notify("switchMiss");return;}
  const saved=await writeLights(current,old=>toggleLightSwitch(old,hit.id,hit.enabled));
  if(current())notify(saved?(hit.enabled?"switchOff":"switchOn"):"error",saved?"SUCCESS":"ERROR");
 };
 refresh(true);return {refresh,toggle,hit:(point:{x:number;y:number})=>enabled()&&!!hitLightSwitch(switches,point)};
}
