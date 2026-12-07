import OBR,{type Item,type Image} from "@owlbear-rodeo/sdk";
import {subscribeSceneItems,subscribeSceneReady} from "../../core/obr/sdkEvents";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {readEmbeddedStatToken} from "../stats/services/statTokenSceneLinks";
import {readStatVitals} from "../stats/services/statVitals";
import {readInitiativeState,subscribeToInitiativeState} from "../initiative/services/initiativeStorage";
import type {InitiativeEncounterState} from "../initiative/initiativeTypes";
import {readBossProfile,safeBossImage,type BossCandidate} from "./bossModel";
export type SceneBoss=BossCandidate&{sourceName:string;tokenImage:string;tracked:boolean;hp?:{current:number;max:number}};
export type BossScene={ready:boolean;encounter:InitiativeEncounterState|null;bosses:SceneBoss[]};
export function sceneBosses(items:Item[]):SceneBoss[]{
 return items.flatMap(item=>{
  if(!isSupportedTacticalTokenItem(item))return [];
  const profile=readBossProfile(item.metadata);if(!profile)return [];
  const token=readEmbeddedStatToken(item),hp=readStatVitals(token?.trackers??[]).hp;
  const tokenImage=safeBossImage((item as Image).image?.url);
  return [{id:item.id,visible:item.visible,profile,sourceName:token?.name??item.name,tokenImage,image:profile.imageUrl||tokenImage,tracked:!!token&&token.isTracked!==false,hp,ratio:hp?hp.current/hp.max:undefined}];
 });
}
// No polling or network transport: the authoritative item and encounter
// subscriptions also update the HUD when HP changes. Discard stale reads.
export function observeBossScene(emit:(value:BossScene)=>void,onError:(error:unknown)=>void=console.warn):()=>void{
 let active=true,sceneEpoch=0,itemRevision=0,roomRevision=0;
 const room=OBR.room.id;
 let sceneReady=false,loadedItems=false,encounter:InitiativeEncounterState|null=null,bosses:SceneBoss[]=[];
 let signature="";
 const valid=()=>active&&OBR.room.id===room;
 const publish=()=>{
  if(!valid())return;
  const value:BossScene={ready:sceneReady&&loadedItems&&encounter!==null,encounter,bosses};
  const next=JSON.stringify(value);
  if(next!==signature){signature=next;emit(value);}
 };
 const itemsChanged=(items:Item[])=>{if(!valid()||!sceneReady)return;itemRevision++;loadedItems=true;bosses=sceneBosses(items);publish();};
 const offItems=subscribeSceneItems(itemsChanged);
 const offState=subscribeToInitiativeState(state=>{if(valid()&&sceneReady){roomRevision++;encounter=state;publish();}});
 async function loadScene(ready:boolean){
  if(!valid())return;
  const epoch=++sceneEpoch;sceneReady=ready;loadedItems=false;encounter=null;bosses=[];publish();
  if(!ready)return;
  const revision=itemRevision,initialState=roomRevision;
  void readInitiativeState().then(state=>{if(valid()&&epoch===sceneEpoch&&initialState===roomRevision){encounter=state;publish();}}).catch(error=>{if(valid()&&epoch===sceneEpoch)onError(error);});
  try{
   const items=await OBR.scene.items.getItems();
   if(valid()&&epoch===sceneEpoch&&revision===itemRevision)itemsChanged(items);
  }catch(error){if(valid()&&epoch===sceneEpoch)onError(error);}
 }
 const offScene=subscribeSceneReady(ready=>void loadScene(ready));
 const initialScene=sceneEpoch;
 void OBR.scene.isReady().then(ready=>{if(valid()&&initialScene===sceneEpoch)void loadScene(ready);}).catch(onError);
 return ()=>{active=false;sceneEpoch++;offItems();offScene();offState();};
}
