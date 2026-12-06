import {SectionTabs} from "../../shared/components/SectionTabs";
import {useAppPreferences} from "../../core/preferences/AppPreferencesProvider";
import {useEffect,useMemo,useState,useRef} from "react";
import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {Ruler,Footprints,Crosshair,Layers} from "lucide-react";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {useI18n} from "../../i18n";
import {useRememberedChoice} from "../../shared/hooks/useRememberedUi";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {readEmbeddedStatToken} from "../stats/services/statTokenSceneLinks";
import {useObrGridScale} from "./hooks/useObrGridScale";
import {useObrSceneItems} from "./hooks/useObrSceneItems";
import {itemToTrackedItem} from "./services/rangeItemSelection";
import {createRangeGeometryCache,geometryInputs,geometryInputsSignature} from "./services/rangeGeometryCache";
import {canControlRange} from "./services/rangeControlPermissions";
import {updateRangeTurnToken,toggleRangeReach} from "./services/rangeTokenActions";
import {updateRangeToken,prepareRangePoint} from "./services/rangeTokenActions";
import {initiativeTurnKey} from "../initiative/services/initiativeTurnPresentationModel";
import {activeRangeTokenId,effectiveRangeProfile,patchTurnRange,type TurnRangePatch} from "./services/rangeTurnModel";
import {readInitiativeState,subscribeToInitiativeState,mutateInitiativeState} from "../initiative/services/initiativeStorage";
import type {InitiativeEncounterState} from "../initiative/initiativeTypes";
import {rangeParticipantMap,rangeParticipantListed,rangeParticipantVisible} from "./services/rangeInitiativeMembership";
import {readRangeTokenProfile,selectedRangeOrigin,type RangeTokenProfile} from "./services/rangeTokenProfile";
import {readReachLibrary,subscribeReachLibrary,openReachLibrary} from "./services/reachLibraryStorage";
import type {ReachCategory,EquippedReach} from "./services/reachModel";
import {changeReachObjects} from "./services/rangeTokenActions";
import {RangeTokenCard} from "./components/RangeTokenCard";
import type {RangeTrackedItem} from "./rangeTypes";
import "../../shared/styles/coreWorkspace.css";
import "./rangeWorkspace.css";

const VIEWS=["distance","movement","reach"] as const;
type View=typeof VIEWS[number];
export function RangePage({obr}:{obr:ObrReadyState}){
 const {gameSystem:system}=useAppPreferences();
 const {language,t}=useI18n();const tr=(key:string)=>t("range."+key);
 const [view,setView]=useRememberedChoice<View>("range/view","distance",VIEWS);
 const grid=useObrGridScale(obr.isReady),scene=useObrSceneItems(obr.isReady);
 const [role,setRole]=useState<"GM"|"PLAYER"|null>(null);
 const [playerId,setPlayerId]=useState<string|undefined>();
 const [error,setError]=useState<string|null>(null),[armed,setArmed]=useState<string|null>(null);
 const [library,setLibrary]=useState<ReachCategory[]>([]);
 useEffect(()=>{
  setLibrary([]);
  if(!obr.isReady||role!=="GM"||view!=="reach")return;
  let active=true,changed=false;
  const failed=(e:unknown)=>{if(active){setLibrary([]);setError(t("range.libraryError")+" "+String(e));}};
  const off=subscribeReachLibrary(next=>{changed=true;if(active)setLibrary(next);},system,failed);
  void readReachLibrary(system).then(next=>{if(active&&!changed)setLibrary(next);}).catch(failed);
  return()=>{active=false;off();};
 },[obr.isReady,system,role,view,t]);
 useEffect(()=>{
   setRole(null);
   if(!obr.isReady)return;
   let active=true,revision=0;
   const off=OBR.player.onChange(p=>{revision++;if(active){setRole(p.role);setPlayerId(p.id);}});
   const initial=revision;
   void Promise.all([OBR.player.getRole(),OBR.player.getId()]).then(([r,id])=>{if(active&&initial===revision){setRole(r);setPlayerId(id);}}).catch(()=>undefined);
   return()=>{active=false;off();};
 },[obr.isReady]);
 const [encounter,setEncounter]=useState<InitiativeEncounterState|null>(null);
 useEffect(()=>{
   setEncounter(null);
   if(!obr.isReady)return;
   let active=true,changed=false;
   const off=subscribeToInitiativeState(s=>{changed=true;if(active)setEncounter(s);});
   void readInitiativeState().then(s=>{if(active&&!changed)setEncounter(s);}).catch(()=>undefined);
   return()=>{active=false;off();};
 },[obr.isReady]);
 const members=useMemo(()=>rangeParticipantMap(encounter),[encounter]);
 const all=useMemo(()=>scene.items.filter(isSupportedTacticalTokenItem).filter(i=>role!==null&&rangeParticipantListed(members.get(i.id),i.visible!==false,role==="GM")),[scene.items,role,members]);
 const turnKey=encounter?initiativeTurnKey(encounter):null;
 const visible=all.filter(i=>rangeParticipantVisible(members.get(i.id),i.visible!==false,role==="GM"));
 const activeId=visible.find(i=>i.id===activeRangeTokenId(encounter))?.id;
 const tracked=useMemo(()=>[...all].sort((a,b)=>Number(b.id===activeId)-Number(a.id===activeId)||tokenName(a).localeCompare(tokenName(b),language)),[all,language,members,activeId]);
 const origin=activeId?visible.find(i=>i.id===activeId):turnKey?undefined:selectedRangeOrigin(visible,system);
 const targets=visible.filter(i=>i.id!==origin?.id&&readRangeTokenProfile(i.metadata,system).target);
 const profiles=useMemo(()=>new Map(all.map(i=>[i.id,effectiveRangeProfile(readRangeTokenProfile(i.metadata,system),encounter,i.id)])),[all,system,encounter]);
 const needsGeometry=view==="distance"?visible.some(i=>{const p=profiles.get(i.id)!;return p.distances||p.ribbon;}):view==="reach"&&visible.some(i=>profiles.get(i.id)!.reachObjects.some(o=>o.show));
 const geometryItems=needsGeometry?visible:[];
 // Cache is scoped to the currently loaded scene, role and grid. The
 // geometry list changes only for the affected native transforms.
 const scope=JSON.stringify([obr.isReady?OBR.room.id:"",scene.sceneEpoch,role,playerId,grid.dpi,grid.rawScale,grid.gridType]);
 const inputs=geometryInputs(geometryItems,scene.items);
 const signature=JSON.stringify([scope,geometryInputsSignature(inputs)]);
 const cache=useMemo(()=>createRangeGeometryCache(itemToTrackedItem),[]);
 const scopeRef=useRef<string|undefined>(undefined);
 const [geometry,setGeometry]=useState<{signature:string;items:RangeTrackedItem[]}>({signature:"",items:[]});
 useEffect(()=>()=>cache.clear(),[cache]);
 useEffect(()=>{
  let active=true;
  if(scopeRef.current!==scope){cache.clear();scopeRef.current=scope;}
  if(!inputs.length){cache.clear();setGeometry({signature,items:[]});return;}
  void cache.resolve(inputs).then(items=>{if(active&&items)setGeometry({signature,items});}).catch(()=>{if(active)setGeometry({signature,items:[]});});
  return()=>{active=false;cache.cancelPending();};
 },[signature,cache]);
 const resolved=useMemo(()=>new Map((geometry.signature===signature?geometry.items:[]).map(i=>[i.itemId,i])),[geometry,signature]);
 const isGm=role==="GM";
 async function change(id:string,patch:Partial<RangeTokenProfile>){
   setError(null);
   try{
    if(turnKey&&id===activeId&&(patch.arrows!==undefined||patch.circles!==undefined)){
     const {arrows,circles,...rest}=patch;
     const temporary:TurnRangePatch={};
     if(arrows!==undefined)temporary.arrows=arrows;
     if(circles!==undefined)temporary.circles=circles;
     await updateRangeTurnToken(id,turnKey,temporary);
     if(Object.keys(rest).length)await updateRangeToken(id,rest);
    }else await updateRangeToken(id,patch);
   }
   catch(e){setError(e instanceof Error?e.message:String(e));}
 }
 async function changeReach(id:string,fn:(objects:EquippedReach[])=>EquippedReach[]){
   setError(null);
   try{await changeReachObjects(id,fn);}catch(e){setError(String(e));}
 }
 async function toggleReach(id:string,objectId:string,show:boolean){
   setError(null);
   try{
    if(turnKey&&id===activeId)await updateRangeTurnToken(id,turnKey,{reachId:show?objectId:null});
    else await toggleRangeReach(id,objectId,show);
   }catch(e){setError(String(e));}
 }
 async function point(id:string){
   setError(null);
   try{await prepareRangePoint(id);setArmed(id);}
   catch(e){setError(e instanceof Error?e.message:String(e));}
 }
 function tokenName(item:Item){return members.get(item.id)?.name||readEmbeddedStatToken(item)?.name||item.name||item.id;}
 useEffect(()=>{setArmed(null);},[turnKey]);
 useEffect(()=>{if(armed){const item=tracked.find(i=>i.id===armed);if(!item)setArmed(null);}},[armed,tracked]);
 const ready=scene.itemsReady&&role!==null&&encounter!==null;
 const tabs=[{id:"distance",Icon:Ruler},{id:"movement",Icon:Footprints},{id:"reach",Icon:Crosshair}] as const;
 return <div className="core-ws range-ws" data-ui-scroll-view={view}>
   <header className="core-ws-heading"><div><h1>{tr("title")}</h1><p>{tr("subtitle")}</p></div><Ruler size={21}/></header>
   <SectionTabs label={tr("sections")} value={view} items={tabs.map(({id,Icon})=>({id,label:tr("tab."+id),icon:<Icon size={15}/>}))} onChange={setView}/>
   {view==="reach"&&isGm?<button className="range-primary" type="button" onClick={()=>void openReachLibrary().catch(e=>setError(String(e)))}><Layers size={15}/>{tr("reachLibrary")}</button>:null}
   {error?<div className="core-ws-surface core-ws-error" role="alert">{tr("saveError")} {error}</div>:null}
   {!ready?<p role="status">{tr(obr.isReady?"loading":"offline")}</p>:!tracked.length?<div className="core-ws-surface"><p>{tr("noTracked")}</p></div>:tracked.map(item=><RangeTokenCard key={JSON.stringify([item.id,view,turnKey,system])} id={item.id} combatFocus={!!turnKey} current={item.id===activeId} name={tokenName(item)} type={members.get(item.id)?.type??readEmbeddedStatToken(item)?.tokenType??"other"} hidden={!rangeParticipantVisible(members.get(item.id),item.visible!==false,isGm)}
    profile={profiles.get(item.id)!} view={view} isGm={isGm} canControl={canControlRange(isGm,playerId,item,members.get(item.id))} grid={grid} geometry={resolved.get(item.id)}
    others={visible.filter(i=>i.id!==item.id).flatMap(i=>{const g=resolved.get(i.id);return g?[{...g,name:tokenName(i)}]:[];})}
    isOrigin={origin?.id===item.id} isTarget={targets.some(i=>i.id===item.id)} geometryPending={needsGeometry&&geometry.signature!==signature}
    armed={armed===item.id} library={isGm?library:[]} onReachChange={fn=>void changeReach(item.id,fn)} onToggleReach={(objectId,show)=>void toggleReach(item.id,objectId,show)} onPatch={patch=>void change(item.id,patch)} onPoint={()=>void point(item.id)}/>)}

 </div>;
}
