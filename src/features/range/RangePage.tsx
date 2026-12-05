import {useEffect,useMemo,useState} from "react";
import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {Ruler,Footprints,Crosshair,RefreshCw} from "lucide-react";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {useI18n} from "../../i18n";
import {useRememberedChoice} from "../../shared/hooks/useRememberedUi";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {readEmbeddedStatToken} from "../stats/services/statTokenSceneLinks";
import {useObrGridScale} from "./hooks/useObrGridScale";
import {useObrSceneItems} from "./hooks/useObrSceneItems";
import {itemsToTrackedItems} from "./services/rangeItemSelection";
import {updateRangeToken,prepareRangePoint} from "./services/rangeTokenActions";
import {readInitiativeState,subscribeToInitiativeState} from "../initiative/services/initiativeStorage";
import type {InitiativeEncounterState} from "../initiative/initiativeTypes";
import {rangeParticipantMap,rangeParticipantListed,rangeParticipantVisible} from "./services/rangeInitiativeMembership";
import {readRangeTokenProfile,selectedRangeOrigin,type RangeTokenProfile} from "./services/rangeTokenProfile";
import {createRangePreset,defaultRangePresets} from "./services/rangePresets";
import {readRangePreferences,writeRangePreferences} from "./services/rangeStorage";
import {validDpi,formatNumber} from "./services/rangeUnits";
import {RangePresetManager} from "./components/RangePresetManager";
import {RangeTokenCard} from "./components/RangeTokenCard";
import type {RangeTrackedItem} from "./rangeTypes";
import "../../shared/styles/coreWorkspace.css";
import "./rangeWorkspace.css";

const VIEWS=["distance","movement","reach"] as const;
type View=typeof VIEWS[number];
export function RangePage({obr}:{obr:ObrReadyState}){
 const {language,t}=useI18n();const tr=(key:string)=>t("range."+key);
 const [view,setView]=useRememberedChoice<View>("range/view","distance",VIEWS);
 const grid=useObrGridScale(obr.isReady),scene=useObrSceneItems(obr.isReady);
 const [role,setRole]=useState<"GM"|"PLAYER"|null>(null);
 const [error,setError]=useState<string|null>(null),[armed,setArmed]=useState<string|null>(null);
 const [prefs,setPrefs]=useState(readRangePreferences);
 useEffect(()=>{writeRangePreferences(prefs);},[prefs]);
 useEffect(()=>{
   setRole(null);
   if(!obr.isReady)return;
   let active=true,revision=0;
   const off=OBR.player.onChange(p=>{revision++;if(active)setRole(p.role);});
   const initial=revision;
   void OBR.player.getRole().then(r=>{if(active&&initial===revision)setRole(r);}).catch(()=>undefined);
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
 const tracked=useMemo(()=>[...all].sort((a,b)=>tokenName(a).localeCompare(tokenName(b),language)),[all,language,members]);
 const visible=all.filter(i=>rangeParticipantVisible(members.get(i.id),i.visible!==false,role==="GM"));
 const origin=selectedRangeOrigin(visible);
 const targets=visible.filter(i=>i.id!==origin?.id&&readRangeTokenProfile(i.metadata).target);
 const needsGeometry=view==="distance"?tracked.some(i=>readRangeTokenProfile(i.metadata).distances||readRangeTokenProfile(i.metadata).ribbon):view==="reach"&&!!origin;
 const geometryItems=needsGeometry?visible:[];
 // Only geometry changes trigger expensive bounds lookups, not Stats counters.
 const signature=JSON.stringify(geometryItems.map(i=>[i.id,i.name,i.position,i.scale,i.rotation,i.visible,"image" in i?i.image:null,"grid" in i?i.grid:null]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
 const [geometry,setGeometry]=useState<{signature:string;items:RangeTrackedItem[]}>({signature:"",items:[]});
 useEffect(()=>{
  let active=true;
  if(!geometryItems.length){setGeometry({signature,items:[]});return;}
  void itemsToTrackedItems(geometryItems).then(items=>{if(active)setGeometry({signature,items});}).catch(()=>{if(active)setGeometry({signature,items:[]});});
  return()=>{active=false;};
 },[signature]);
 const resolved=useMemo(()=>new Map((geometry.signature===signature?geometry.items:[]).map(i=>[i.itemId,i])),[geometry,signature]);
 const isGm=role==="GM";
 async function change(id:string,patch:Partial<RangeTokenProfile>){
   setError(null);
   try{await updateRangeToken(id,patch);}
   catch(e){setError(e instanceof Error?e.message:String(e));}
 }
 async function point(id:string){
   setError(null);
   try{await prepareRangePoint(id);setArmed(id);}
   catch(e){setError(e instanceof Error?e.message:String(e));}
 }
 function tokenName(item:Item){return members.get(item.id)?.name||readEmbeddedStatToken(item)?.name||item.name||item.id;}
 useEffect(()=>{if(armed){const item=tracked.find(i=>i.id===armed);if(!item)setArmed(null);}},[armed,tracked]);
 const ready=scene.itemsReady&&role!==null&&encounter!==null;
 const tabs=[{id:"distance",Icon:Ruler},{id:"movement",Icon:Footprints},{id:"reach",Icon:Crosshair}] as const;
 return <div className="core-ws range-ws" data-ui-scroll-view={view}>
   <header className="core-ws-heading"><div><h1>{tr("title")}</h1><p>{tr("subtitle")}</p></div><Ruler size={21}/></header>
   <nav className="core-ws-tabs" aria-label={tr("sections")}>{tabs.map(({id,Icon})=><button type="button" key={id} aria-pressed={view===id} onClick={()=>setView(id)}><Icon size={15}/>{tr("tab."+id)}</button>)}</nav>
   <section className="core-ws-surface range-selection">
    <div className="range-section-head"><h2>{tr("trackedTokens")} ({tracked.length})</h2><button className="range-icon" type="button" disabled={!obr.isReady} onClick={scene.refreshItems} title={tr("refresh")} aria-label={tr("refresh")}><RefreshCw size={15}/></button></div>
    <div className="range-grid-meta"><span>{tr("grid")}: {validDpi(grid.dpi)?formatNumber(grid.dpi,language)+" px":"—"}</span><span>{tr("scale")}: {grid.rawScale||"—"}</span></div>
    <p>{tr(view==="distance"?"distanceTokenHelp":view==="movement"?"movementTokenHelp":"reachTokenHelp")}</p>
    {view==="reach"?<div className="range-grid-meta"><span>{tr("origin")}: {origin?tokenName(origin):"—"}</span><span>{tr("targets")}: {targets.length}</span></div>:null}
    {!isGm&&role!==null?<p>{tr("readOnly")}</p>:null}
   </section>
   {error?<div className="core-ws-surface core-ws-error" role="alert">{tr("saveError")} {error}</div>:null}
   {!ready?<p role="status">{tr(obr.isReady?"loading":"offline")}</p>:!tracked.length?<div className="core-ws-surface"><p>{tr("noTracked")}</p></div>:tracked.map(item=><RangeTokenCard key={item.id} id={item.id} name={tokenName(item)} type={members.get(item.id)?.type??readEmbeddedStatToken(item)?.tokenType??"other"} hidden={!rangeParticipantVisible(members.get(item.id),item.visible!==false,isGm)}
    profile={readRangeTokenProfile(item.metadata)} view={view} isGm={isGm} grid={grid} geometry={resolved.get(item.id)}
    others={(view==="reach"?targets:visible).filter(i=>i.id!==item.id).flatMap(i=>{const g=resolved.get(i.id);return g?[{...g,name:tokenName(i)}]:[];})}
    isOrigin={origin?.id===item.id} isTarget={targets.some(i=>i.id===item.id)} geometryPending={needsGeometry&&geometry.signature!==signature}
    armed={armed===item.id} presets={prefs.presets} onPatch={patch=>void change(item.id,patch)} onPoint={()=>void point(item.id)}/>)}
   {view==="reach"&&isGm?<RangePresetManager presets={prefs.presets} onAdd={(name,value,unit)=>setPrefs(p=>({...p,presets:[...p.presets,createRangePreset(name,value,unit)]}))} onRemove={id=>setPrefs(p=>({...p,presets:p.presets.filter(x=>x.isDefault||x.id!==id)}))} onReset={()=>setPrefs(p=>({...p,presets:defaultRangePresets}))}/>:null}
 </div>;
}
