import {subscribeSceneReady} from "../../../core/obr/sdkEvents";
import {useEffect,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {isObrReady} from "../../../core/obr/obrReady";
import type {RangeGridInfo} from "../rangeTypes";
export function useObrGridScale(isReady:boolean):RangeGridInfo{
 const [info,setInfo]=useState<RangeGridInfo>({});
 useEffect(()=>{
  setInfo({});
  if(!isReady||!isObrReady())return;
  let active=true,revision=0,sceneReady=false;
  async function load(){
   const gen=++revision;
   try{
    const ready=await OBR.scene.isReady();
    if(!active||gen!==revision)return;
    sceneReady=ready;
    if(!ready){setInfo({});return;}
    const [dpi,scale,gridType]=await Promise.all([OBR.scene.grid.getDpi(),OBR.scene.grid.getScale(),OBR.scene.grid.getType()]);
    if(active&&gen===revision)setInfo({dpi,rawScale:scale.raw,gridType});
   }catch{if(active&&gen===revision)setInfo({});}
  }
  const offGrid=OBR.scene.grid.onChange(grid=>{if(active&&sceneReady){revision++;setInfo({dpi:grid.dpi,rawScale:grid.scale,gridType:grid.type});}});
  const offReady=subscribeSceneReady(ready=>{if(active){revision++;sceneReady=ready;setInfo({});if(ready)void load();}});
  void load();
  return()=>{active=false;revision++;offGrid();offReady();};
 },[isReady]);
 return info;
}
