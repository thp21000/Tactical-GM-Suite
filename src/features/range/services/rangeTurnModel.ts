import type {InitiativeEncounterState} from "../../initiative/initiativeTypes";
import {activeParticipant,isCombatActive} from "../../initiative/services/initiativeEncounter.ts";
import {initiativeTurnKey} from "../../initiative/services/initiativeTurnPresentationModel.ts";
import type {RangeTokenProfile} from "./rangeTokenProfile";
export type TurnRangePatch=Partial<Pick<NonNullable<InitiativeEncounterState["turnRange"]>,"arrows"|"circles"|"reachId">>;
export function activeRangeTokenId(s:InitiativeEncounterState|null|undefined):string|undefined{
 return s&&isCombatActive(s)?activeParticipant(s)?.sourceItemId:undefined;
}
export function readTurnRange(s:InitiativeEncounterState|null|undefined){
 if(!s)return undefined;
 const key=initiativeTurnKey(s),sourceItemId=activeRangeTokenId(s),data=s.turnRange;
 if(!key||!sourceItemId||!data||data.key!==key||data.sourceItemId!==sourceItemId)return undefined;
 return {key,sourceItemId,arrows:typeof data.arrows==="boolean"?data.arrows:undefined,circles:typeof data.circles==="boolean"?data.circles:undefined,reachId:data.reachId===null||typeof data.reachId==="string"?data.reachId:undefined};
}
export function patchTurnRange(s:InitiativeEncounterState,expectedKey:string,sourceItemId:string,patch:TurnRangePatch):InitiativeEncounterState{
 if(initiativeTurnKey(s)!==expectedKey||activeRangeTokenId(s)!==sourceItemId)return s;
 return {...s,turnRange:{key:expectedKey,sourceItemId,...readTurnRange(s),...patch}};
}
export function clearChangedTurnRange(previous:InitiativeEncounterState,next:InitiativeEncounterState):InitiativeEncounterState{
 if(!next.turnRange)return next;
 if(initiativeTurnKey(previous)===initiativeTurnKey(next)&&readTurnRange(next))return next;
 const {turnRange,...rest}=next;return rest;
}
export function effectiveRangeProfile(p:RangeTokenProfile,s:InitiativeEncounterState|null|undefined,id:string):RangeTokenProfile{
 const room=readTurnRange(s);
 const token=p.turnControls;
 const local=s&&token&&token.key===initiativeTurnKey(s)&&token.sourceItemId===id&&activeRangeTokenId(s)===id?token:undefined;
 const data=local?{...(room?.sourceItemId===id?room:{}),...Object.fromEntries(Object.entries(local).filter(([,v])=>v!==undefined))} as NonNullable<RangeTokenProfile["turnControls"]>:room;
 if(!data||data.sourceItemId!==id)return p;
 return {...p,arrows:data.arrows??p.arrows,circles:data.circles??p.circles,
 reachObjects:data.reachId===undefined?p.reachObjects:p.reachObjects.map(o=>({...o,show:o.id===data.reachId}))};
}
export function defaultRibbonSource<T extends {id:string}>(items:readonly T[],s:InitiativeEncounterState,metadata:{tokenId?:unknown;turnKey?:unknown}|undefined,selected:T|undefined,origin:T|undefined):T|undefined{
 const key=initiativeTurnKey(s);
 const explicit=metadata?.turnKey===(key??"")?items.find(i=>i.id===metadata?.tokenId):undefined;
 if(isCombatActive(s))return explicit??items.find(i=>i.id===activeRangeTokenId(s));
 return explicit??selected??origin??(items.length===1?items[0]:undefined);
}
