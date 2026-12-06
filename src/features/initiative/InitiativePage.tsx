import {BackupPanel} from "../../shared/components/BackupPanel";
import {useAppPreferences} from "../../core/preferences/AppPreferencesProvider";
import {useState,useMemo,Fragment} from "react";
import type {InitiativeParticipant} from "./initiativeTypes";
import {InitiativeGroupHeader} from "./components/InitiativeGroupHeader";
import {ListOrdered,Play,Square} from "lucide-react";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {useI18n} from "../../i18n";
import {useInitiativeState} from "./hooks/useInitiativeState";
import {canStep,visibleParticipants,isCombatActive,normalizeParticipantType} from "./services/initiativeEncounter";
import {useObrSceneItems} from "../range/hooks/useObrSceneItems";
import {readEmbeddedStatToken} from "../stats/services/statTokenSceneLinks";
import {readTokenPlayerAssignment} from "../../core/tokens/tokenPlayerAssignment";
import {canViewerSeeCondition} from "../stats/services/statPermissions";
import {useStatPermissionViewer} from "../stats/hooks/useStatPermissionViewer";
import {participantVitals} from "./services/initiativeHealth";
import {initiativeTurnKey} from "./services/initiativeTurnPresentationModel";
import {InitiativeReachResults} from "./components/InitiativeReachResults";
import {InitiativeRangeControls} from "./components/InitiativeRangeControls";
import {readRangeTokenProfile} from "../range/services/rangeTokenProfile";
import {effectiveRangeProfile} from "../range/services/rangeTurnModel";
import {canControlRange} from "../range/services/rangeControlPermissions";
import {updateRangeTurnToken} from "../range/services/rangeTokenActions";
import {rangeSourceVisible} from "../range/services/rangeInitiativeMembership";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {InitiativeRoundControls} from "./components/InitiativeRoundControls";
import {InitiativeParticipantCard} from "./components/InitiativeParticipantCard";
import "../../shared/styles/coreWorkspace.css";
import "./initiativeWorkspace.css";

export function InitiativePage({obr}:{obr:ObrReadyState}){
 const {gameSystem:system}=useAppPreferences();
 const {t}=useI18n();const tr=(key:string)=>t("initiative."+key);
 const state=useInitiativeState(obr);
 const {encounter,isGm,busy,loaded,error}=state;
 const {items,itemsReady}=useObrSceneItems(obr.isReady);
 const {viewer}=useStatPermissionViewer(obr.isReady);
 const byId=useMemo(()=>new Map(items.map(item=>[item.id,item])),[items]);
 const [confirmEnd,setConfirmEnd]=useState(false);
 const ready=loaded&&state.roleKnown;
 const combat=isCombatActive(encounter);
 const displayed=ready?visibleParticipants(encounter,isGm).filter(p=>isGm||!p.sourceItemId||(itemsReady&&byId.has(p.sourceItemId)&&byId.get(p.sourceItemId)?.visible!==false)):[];
 const blocks:{id:string;group?:string;members:InitiativeParticipant[]}[]=[];
 for(const p of displayed){
   const last=blocks[blocks.length-1];
   if(p.groupId&&last?.id===p.groupId)last.members.push(p);
   else blocks.push({id:p.groupId??p.id,group:p.groupId?p.groupName??tr("group"):undefined,members:[p]});
 }
 const current=ready&&combat?state.activeParticipant:undefined;
 const turnKey=initiativeTurnKey(encounter);
 const currentItem=current?.sourceItemId?byId.get(current.sourceItemId):undefined;
 const rangeProfile=currentItem&&isSupportedTacticalTokenItem(currentItem)&&currentItem.visible!==false?effectiveRangeProfile(readRangeTokenProfile(currentItem.metadata,system),encounter,currentItem.id):undefined;
 const canControlCurrent=!!currentItem&&canControlRange(isGm,viewer.role==="player"?viewer.playerId:undefined,currentItem,current);
 const [rangeError,setRangeError]=useState("");
 const activeReach=combat&&currentItem&&(rangeSourceVisible(current,currentItem.visible!==false,isGm)||canControlCurrent)?rangeProfile?.reachObjects.filter(o=>o.show)??[]:[];
 const hidden=!!current&&!isGm&&!displayed.some(p=>p.id===current.id);
 const activeName=hidden?tr("hiddenTurn"):current?.name??tr("noActive");
 if(ready&&!isGm&&!combat)return <div className="core-ws init-ws"><p className="init-no-combat" role="status">{tr("noCombat")}</p></div>;
 return <div className="core-ws init-ws">
   <header className="core-ws-heading"><h1>{tr("title")}</h1><div className="init-heading-actions">{ready&&isGm?<button type="button" className={combat?"init-danger":"init-primary"} disabled={busy} onClick={()=>combat?setConfirmEnd(v=>!v):void state.startCombat()}>{combat?<Square size={13}/>:<Play size={13}/>} {tr(combat?"endCombat":"startCombat")}</button>:null}<ListOrdered size={20} aria-hidden="true"/></div></header>
   {ready&&isGm?<BackupPanel scope="initiative"/>:null}
   {error?<div className="core-ws-surface init-error" role="alert"><strong>{tr("error")}</strong><p>{error}</p><button type="button" disabled={busy} onClick={state.retry}>{tr("retry")}</button></div>:null}
   {!ready?<p role="status">{tr("loading")}</p>:<>
     {isGm&&combat&&confirmEnd?<section className="core-ws-surface init-confirm"><p>{tr("confirmEnd")}</p><div><button type="button" className="init-danger" disabled={busy} onClick={()=>void state.endCombat().then(ok=>{if(ok)setConfirmEnd(false);})}>{tr("confirm")}</button><button type="button" onClick={()=>setConfirmEnd(false)}>{tr("cancel")}</button></div></section>:null}
     {combat?<InitiativeRoundControls round={encounter.round} activeName={activeName} hasActive={!!current} isGm={isGm} busy={busy} canNext={canStep(encounter,1)} canPrevious={canStep(encounter,-1)} onNextTurn={state.goToNextTurn} onPreviousTurn={state.goToPreviousTurn}/>:<p>{tr("prepare")}</p>}
     {rangeError?<p role="alert">{rangeError}</p>:null}
     {combat&&canControlCurrent&&turnKey&&currentItem&&rangeProfile?<InitiativeRangeControls key={turnKey} profile={rangeProfile} busy={busy} onChange={async patch=>{try{setRangeError("");await updateRangeTurnToken(currentItem.id,turnKey,patch);return true;}catch(e){setRangeError(String(e));return false;}}}/>:null}
     <section className="core-ws-section">
       <div className="init-list-heading"><h2>{tr("participants")}</h2><span className="core-ws-meta">{busy?tr("saving"):""}</span></div>
       {!displayed.length?<div className="core-ws-surface"><strong>{tr(isGm?"empty":"emptyPlayer")}</strong>{isGm?<p>{tr("emptyHelp")}</p>:null}</div>:<div className="init-list">
         {blocks.map(block=><Fragment key={block.id}>
          {block.group?<section className="init-group"><InitiativeGroupHeader name={block.group} members={block.members} isGm={isGm} busy={busy} onScore={state.updateInitiative} onToggle={state.toggleGroup}/>
          {block.members.map(renderParticipant)}</section>:block.members.map(renderParticipant)}
         </Fragment>)}
       </div>}
     </section>
   </>}
 </div>;

 function renderParticipant(p:InitiativeParticipant){
           const item=p.sourceItemId?byId.get(p.sourceItemId):undefined;
           const token=item?readEmbeddedStatToken(item):undefined;
           const assignment=item?readTokenPlayerAssignment(item):undefined;
           const profile=token&&assignment?{...token,assignedPlayerId:assignment.playerId,assignedPlayerName:assignment.playerName}:token;
           const conditions=profile?profile.conditions.filter(c=>isGm||(viewer.role==="player"?canViewerSeeCondition(profile,c,viewer):c.visibility==="public")):[];
           return <InitiativeParticipantCard key={p.id} grouped={!!p.groupId} participant={item?{...p,type:normalizeParticipantType(profile?.tokenType)}:p} vitals={participantVitals(profile?.trackers??[],profile?.tokenType,isGm)} conditions={conditions} isCurrentTurn={p.id===current?.id} reachResults={p.id===current?.id&&currentItem&&activeReach.length>0?<InitiativeReachResults key={turnKey??currentItem.id} sourceId={currentItem.id} objects={activeReach} items={items} participants={encounter.participants} isGm={isGm} isReady={obr.isReady&&itemsReady}/>:undefined} isGm={isGm} busy={busy} onToggleActive={state.toggleActive} onToggleHidden={state.toggleHidden} onUpdate={state.updateParticipant} onUpdateInitiative={state.updateInitiative}/>;
 }
}
