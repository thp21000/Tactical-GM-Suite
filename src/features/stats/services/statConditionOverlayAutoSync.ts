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
  const signatures=new Map<string,string>();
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
      const previous=signatures.get(item.id);
      if(!token.conditions.length&&previous===undefined&&item.visible!==false)continue;
      const sides=occupancy.get(item.id)??{top:false,bottom:false};
      const signature=JSON.stringify([token.id,item.scale,item.rotation,item.visible,sides.top,sides.bottom,
        token.conditions.map(c=>[c.id,c.conditionId,c.updatedAt,c.visibility])]);
      if(previous===signature)continue;
      signatures.set(item.id,signature);
      pending.set(item.id,token);
    }
    for(const id of signatures.keys())if(!present.has(id)){signatures.delete(id);pending.delete(id);}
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
      if(disposed||epoch!==generation||role!=="GM"||!sceneReady)return;
      const [nextScene,nextLocal]=await Promise.all([OBR.scene.items.getItems(),OBR.scene.local.getItems()]);
      if(disposed||epoch!==generation)return;
      scene=nextScene;local=nextLocal;settings=nextSettings;ready=true;inspect();
    }catch(error){console.warn("[Tactical GM Suite / Conditions initial sync]",error);}
  }
  const unsubScene=OBR.scene.items.onChange(items=>{scene=items;inspect();});
  const unsubLocal=OBR.scene.local.onChange(items=>{local=items;inspect();});
  const unsubReady=OBR.scene.onReadyChange(next=>{reset();if(next)void refresh();});
  const unsubSettings=subscribeToStatRoomSettings(next=>{settings=next;inspect();});
  void refresh();
  return ()=>{disposed=true;reset();unsubScene();unsubLocal();unsubReady();unsubSettings();};
}
