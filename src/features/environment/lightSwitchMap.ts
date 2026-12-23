import OBR,{buildShape,buildCurve,type Item} from "@owlbear-rodeo/sdk";
import {subscribeSceneMetadata,subscribeSceneReady,subscribeSceneItems,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {isLightDaytime} from "./lightDayPolicy";
import {LIGHT_SCENE_KEY,parseLights} from "./lightModel";
import {isSupportedLightShape,writeLights} from "./lightSceneService";
import {planLightSwitches,hitLightSwitch,toggleLightSwitch,type LightSwitch} from "./lightSwitchModel";
import {createRenderQueue} from "./environmentRenderQueue";
const OWNER="fr.quentin.tactical-gm-suite/environment/localLightSwitch";
const owned=(i:Item)=>i.metadata[OWNER]===true&&(i.type==="SHAPE"||i.type==="CURVE");
export function createLightSwitchMap(enabled:()=>boolean,notify:(key:string,variant?:"INFO"|"ERROR"|"SUCCESS")=>void){
 let epoch=0,ready=true,sceneSeen="",carrierSeen="",switches:LightSwitch[]=[],signature="";
 const scope=()=>{const ticket=epoch,room=OBR.room.id;return ()=>ready&&ticket===epoch&&room===OBR.room.id;};
 const queue=createRenderQueue(async valid=>{
  const same=scope(),current=()=>same()&&valid();
  if(!current()||!await OBR.scene.isReady()||!current())return;
  const role=await OBR.player.getRole();if(!current())return;
  const active=enabled()&&role==="GM";
  const [meta,items,dpi,local]=await Promise.all([OBR.scene.getMetadata(),OBR.scene.items.getItems(),OBR.scene.grid.getDpi(),OBR.scene.local.getItems(owned)]);
  if(!current())return;
  const next=active?planLightSwitches(parseLights(meta[LIGHT_SCENE_KEY]),items.filter(i=>isSupportedTacticalTokenItem(i)||isSupportedLightShape(i)),dpi,isLightDaytime(meta)):[];
  const sig=JSON.stringify(next);
  switches=next;
  if(sig===signature&&local.length===next.length*2)return;
  // Icons are local, decorative, hit-tested by the active light tool.
  // Never publish shared marker objects or reveal hidden token positions.
  const markers=next.flatMap(s=>{
   const r=s.radius,fill=s.operating==="on"?s.color:s.operating==="standby"?"#68636a":"#30343d";
   const circle=buildShape().shapeType("CIRCLE").width(r*2).height(r*2).position(s.position).fillColor(fill).fillOpacity(.95).strokeColor(s.operating==="on"?"#ffffff":s.operating==="standby"?"#e8c78c":"#9ca3af").strokeOpacity(1).strokeWidth(Math.max(1,r*.10)).layer("CONTROL").locked(true).disableHit(true).metadata({[OWNER]:true}).build();
   const points=(s.enabled?[[-.4,-.08],[-.48,-.4],[-.22,-.65],[.22,-.65],[.48,-.4],[.4,-.08],[.17,.23],[.17,.46],[-.17,.46],[-.17,.23],[-.4,-.08]]:[[-.46,-.46],[.46,.46]]).map(([x,y])=>({x:x*r,y:y*r}));
   const glyph=buildCurve().position(s.position).points(points).closed(s.enabled).tension(0).fillOpacity(0).strokeColor(s.operating==="on"?"#20242c":"#f1f5f9").strokeOpacity(1).strokeWidth(Math.max(1.5,r*.14)).layer("CONTROL").locked(true).disableHit(true).metadata({[OWNER]:true}).build();
   return [circle,glyph];
  });
  if(local.length)await OBR.scene.local.deleteItems(local.map(i=>i.id));
  if(!current())return;
  if(markers.length&&enabled()&&await OBR.player.getRole()==="GM"&&current())await OBR.scene.local.addItems(markers);
  if(current())signature=sig;
 },error=>{signature="";console.warn("[TGM light switches]",error);},20);
 const refresh=(hard=false)=>{if(ready)queue.schedule(hard);};
 subscribeSceneReady(value=>{ready=value;epoch++;switches=[];signature=sceneSeen=carrierSeen="";queue.invalidate();refresh(true);});
 subscribeSceneMetadata(meta=>{const key=JSON.stringify([meta[LIGHT_SCENE_KEY],isLightDaytime(meta)]);if(key!==sceneSeen){sceneSeen=key;refresh(true);}});
 subscribeSceneItems(items=>{const key=JSON.stringify(items.filter(i=>isSupportedTacticalTokenItem(i)||isSupportedLightShape(i)).map(i=>[i.id,i.position]));if(key!==carrierSeen){carrierSeen=key;refresh();}});
 subscribePlayerChange(()=>refresh(true));OBR.scene.grid.onChange(()=>refresh(true));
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
