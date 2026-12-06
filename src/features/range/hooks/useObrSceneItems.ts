import {subscribeSceneReady,subscribeSceneItems} from "../../../core/obr/sdkEvents";
import { useCallback, useEffect, useRef, useState } from "react";
import OBR, { type Item } from "@owlbear-rodeo/sdk";
import { isObrReady } from "../../../core/obr/obrReady";

const empty={items:[] as Item[],itemsReady:false};
export function useObrSceneItems(isReady:boolean){
  const [snapshot,setSnapshot]=useState(empty);
  const [sceneEpoch,setSceneEpoch]=useState(0);
  const refreshRef=useRef<()=>void>(()=>undefined);
  const refreshItems=useCallback(()=>refreshRef.current(),[]);
  useEffect(()=>{
    setSnapshot(empty);setSceneEpoch(n=>n+1);
    if(!isReady||!isObrReady())return;
    let active=true,revision=0,sceneReady:boolean|undefined;
    const refresh=async()=>{
      const generation=++revision;
      try{
        const ready=await OBR.scene.isReady();
        if(!active||generation!==revision)return;
        sceneReady=ready;
        if(!ready){setSnapshot(empty);return;}
        const items=await OBR.scene.items.getItems();
        if(active&&generation===revision)setSnapshot({items,itemsReady:true});
      }catch{if(active&&generation===revision)setSnapshot(empty);}
    };
    refreshRef.current=()=>void refresh();
    const offItems=subscribeSceneItems(items=>{
      if(!active||sceneReady===false)return;
      revision++;setSnapshot({items,itemsReady:true});
    });
    const offReady=subscribeSceneReady(ready=>{
      if(!active)return;
      revision++;sceneReady=ready;setSnapshot(empty);setSceneEpoch(n=>n+1);
      if(ready)void refresh();
    });
    void refresh();
    return()=>{active=false;revision++;refreshRef.current=()=>undefined;offItems();offReady();};
  },[isReady]);
  return {...(isReady?snapshot:empty),sceneEpoch,refreshItems};
}
