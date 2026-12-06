import {readRangeTokenProfile} from "../../range/services/rangeTokenProfile";
import {useAppPreferences} from "../../../core/preferences/AppPreferencesProvider";
import {useEffect,useState} from "react";
import type {Item} from "@owlbear-rodeo/sdk";
import {useI18n} from "../../../i18n";
import {useObrGridScale} from "../../range/hooks/useObrGridScale";
import {itemsToTrackedItems} from "../../range/services/rangeItemSelection";
import {rangeParticipantVisible} from "../../range/services/rangeInitiativeMembership";
import {reachTargetMeasurements} from "../../range/services/reachTargetResults";
import {ReachTargetResults} from "../../range/components/ReachTargetResults";
import {FIST,reachObjectLabel,type EquippedReach} from "../../range/services/reachModel";
import type {RangeTrackedItem} from "../../range/rangeTypes";
import {isSupportedTacticalTokenItem} from "../../../core/tokens/tokenEligibility";
import type {InitiativeParticipant} from "../initiativeTypes";

type Props={sourceId:string;objects:EquippedReach[];items:Item[];participants:InitiativeParticipant[];isGm:boolean;isReady:boolean};
export function InitiativeReachResults({sourceId,objects,items,participants,isGm,isReady}:Props){
 const {gameSystem:system}=useAppPreferences();
 const {t,language}=useI18n();
 const grid=useObrGridScale(isReady);
 const members=new Map(participants.flatMap(p=>p.sourceItemId?[[p.sourceItemId,p] as const]:[]));
 const visible=items.filter(isSupportedTacticalTokenItem).filter(i=>rangeParticipantVisible(members.get(i.id),i.visible!==false,isGm));
 // Ignore unrelated Stats changes. Never render an old geometry snapshot after a token moves or becomes hidden.
 const signature=JSON.stringify(visible.map(i=>[i.id,i.position,i.scale,i.rotation,i.visible,"image" in i?i.image:null,"grid" in i?i.grid:null]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
 const [geometry,setGeometry]=useState<{signature:string;items:RangeTrackedItem[]}|null>(null);
 useEffect(()=>{
  let alive=true;
  if(!isReady)return;
  void itemsToTrackedItems(visible).then(next=>{if(alive)setGeometry({signature,items:next});}).catch(()=>{if(alive)setGeometry({signature,items:[]});});
  return()=>{alive=false;};
 },[isReady,signature,sourceId]);
 const pending=geometry?.signature!==signature;
 const resolved=!geometry||pending?[]:geometry.items.map(i=>({...i,name:members.get(i.itemId)?.name??i.name}));
 const source=items.find(i=>i.id===sourceId);
 const mode=system==="DND5E"?readRangeTokenProfile(source?.metadata??{},system).mode:"center-to-center";
 const measurements=reachTargetMeasurements(resolved.find(i=>i.itemId===sourceId),resolved,grid,mode);
 return <div className="init-reach-results">
  {objects.map(o=><section className="init-reach-object" key={o.id}>
   <div className="init-reach-heading"><strong>{o.id===FIST.id?t("range.fist"):o.name}</strong><span>{reachObjectLabel(o,system,language,t("range.contact"))}</span></div>
   <ReachTargetResults object={o} measurements={measurements} grid={grid} pending={pending}/>
  </section>)}
 </div>;
}
