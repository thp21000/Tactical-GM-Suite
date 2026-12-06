import {subscribePlayerChange,subscribeSceneReady,subscribeSceneItems} from "../../../core/obr/sdkEvents";
import {conditionVisualSignature} from "./statOverlayAudience";
import OBR, { type Item } from "@owlbear-rodeo/sdk";
import type { StatTrackedToken } from "../statTypes";
import { createOrUpdateTokenConditionOverlay } from "./statConditionOverlayObrSync";
import { readEmbeddedStatToken } from "./statTokenSceneLinks";
import { occupiedDockSides } from "./statDockOccupancy";
import { getStatRoomSettings, subscribeToStatRoomSettings, type StatRoomSettings } from "./statRoomSettings";

const DEBOUNCE_MS=250;

// Observe public AND GM-local overlays, including manual removal and name-only
// display. Condition writes and changes of tracker value do not affect sides.
export function setupStatConditionOverlayAutoSync():()=>void {
  let disposed=false,ready=false,running=false,generation=0;
  let timer:ReturnType<typeof setTimeout>|undefined;
  let settings:StatRoomSettings|undefined;
  let scene:Item[]=[],local:Item[]=[];
  const signatures=new Map<string,{signature:string;token:StatTrackedToken}>();
  const pending=new Map<string,StatTrackedToken>();

  function schedule(){
    if(disposed||!ready||running||!pending.size)return;
    if(timer)clearTimeout(timer);
    timer=setTimeout(()=>{timer=undefined;void flush();},DEBOUNCE_MS);
  }
  async function flush(){
    if(disposed||!ready||running)return;
    running=true;const epoch=generation;
    try{
      while(!disposed&&ready&&epoch===generation&&pending.size){
        const [id,token]=pending.entries().next().value as [string,StatTrackedToken];
        pending.delete(id);
        const result=await createOrUpdateTokenConditionOverlay(token);
        if(result.status==="error")console.warn("[Tactical GM Suite / Conditions]",result.message);
        // Bound automatic rebuild bursts; new notifications coalesce by source ID.
        if(pending.size)await new Promise<void>(resolve=>setTimeout(resolve,200));
      }
    }catch(error){console.warn("[Tactical GM Suite / Conditions]",error);}
    finally{running=false;schedule();}
  }
  function inspect(){
    if(disposed||!ready||!settings)return;
    const occupancy=occupiedDockSides([...scene,...local],settings);
    const present=new Set<string>();
    for(const item of scene){
      const token=readEmbeddedStatToken(item);
      if(!token)continue;
      present.add(item.id);
      const previous=signatures.get(item.id)?.signature;
      if(!token.conditions.length&&previous===undefined&&item.visible!==false)continue;
      const sides=occupancy.get(item.id)??{top:false,bottom:false};
      const signature=JSON.stringify([conditionVisualSignature(token),item.scale,item.rotation,item.visible,sides.top,sides.bottom]);
      if(previous===signature)continue;
      signatures.set(item.id,{signature,token});
      pending.set(item.id,token);
    }
    for(const [id,previous] of signatures)if(!present.has(id)){signatures.delete(id);pending.set(id,previous.token);}
    schedule();
  }
  function reset(){
    generation++;ready=false;
    if(timer)clearTimeout(timer);timer=undefined;
    scene=[];local=[];signatures.clear();pending.clear();
  }
  async function refresh(){
    const epoch=generation;
    try{
      const [role,sceneReady,nextSettings]=await Promise.all([OBR.player.getRole(),OBR.scene.isReady(),getStatRoomSettings()]);
      if(disposed||epoch!==generation)return;
      lastRole=role;
      if(role!=="GM"||!sceneReady)return;
      const [nextScene,nextLocal]=await Promise.all([OBR.scene.items.getItems(),OBR.scene.local.getItems()]);
      if(disposed||epoch!==generation)return;
      scene=nextScene;local=nextLocal;settings=nextSettings;ready=true;inspect();
    }catch(error){console.warn("[Tactical GM Suite / Conditions initial sync]",error);}
  }
  const unsubScene=subscribeSceneItems(items=>{scene=items;inspect();});
  const unsubLocal=OBR.scene.local.onChange(items=>{local=items;inspect();});
  const unsubReady=subscribeSceneReady(next=>{reset();if(next)void refresh();});
  let lastRole:string|undefined;
  const unsubRole=subscribePlayerChange(player=>{if(lastRole===player.role)return;lastRole=player.role;reset();if(player.role==="GM")void refresh();});
  const unsubSettings=subscribeToStatRoomSettings(next=>{settings=next;inspect();});
  void refresh();
  return ()=>{disposed=true;reset();unsubScene();unsubLocal();unsubReady();unsubRole();unsubSettings();};
}
