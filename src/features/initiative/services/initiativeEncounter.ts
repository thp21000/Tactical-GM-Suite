import type {InitiativeEncounterState as Encounter,InitiativeParticipant as Participant,InitiativeParticipantInput as Input,InitiativeParticipantType} from "../initiativeTypes";
import {createEmptyEncounter,createParticipant,touchEncounter} from "./initiativeParticipants.ts";
import {sortParticipantsByInitiative} from "./initiativeSorting.ts";

export const participantTypes:readonly InitiativeParticipantType[]=["pc","npc","enemy","mount","object","trap","familiar","other"];
export function normalizeParticipantType(type:unknown):InitiativeParticipantType{
  if(type==="creature")return "enemy";
  if(type==="hazard")return "trap";
  return participantTypes.includes(type as InitiativeParticipantType)?type as InitiativeParticipantType:"other";
}
export function reconcileParticipantTypes(s:Encounter,bySource:ReadonlyMap<string,InitiativeParticipantType>):Encounter{
  let changed=false;
  const participants=s.participants.map(p=>{
    const type=p.sourceItemId?bySource.get(p.sourceItemId):undefined;
    if(type===undefined||type===p.type)return p;
    changed=true;
    return {...p,type,updatedAt:new Date().toISOString()};
  });
  return changed?touchEncounter({...s,participants}):s;
}
export const canTakeTurn=(p:Participant|undefined):p is Participant=>!!p&&p.isActive&&!p.isDefeated;
export const isCombatActive=(s:Encounter)=>s.combatActive??(s.participants.length>0);
export const activeParticipant=(s:Encounter)=>canTakeTurn(s.participants[s.currentTurnIndex])?s.participants[s.currentTurnIndex]:undefined;
const first=(ps:Participant[])=>Math.max(0,ps.findIndex(canTakeTurn));
const finite=(v:unknown,fallback=0)=>typeof v==="number"&&Number.isFinite(v)?v:fallback;
export function normalizeParticipantInput(input:Input):Input{
  return {...input,name:input.name.trim()||"Token",type:normalizeParticipantType(input.type),initiative:finite(input.initiative),tieBreaker:undefined,dndTieOrder:typeof input.dndTieOrder==="number"&&Number.isFinite(input.dndTieOrder)?input.dndTieOrder:undefined,dndZeroPolicy:input.dndZeroPolicy==="keep"||input.dndZeroPolicy==="dead"?input.dndZeroPolicy:undefined,groupId:typeof input.groupId==="string"&&input.groupId?input.groupId:undefined,groupName:typeof input.groupId==="string"&&input.groupId?(typeof input.groupName==="string"&&input.groupName.trim()?input.groupName.trim():"Group"):undefined,conditions:[...new Set(input.conditions.map(x=>x.trim()).filter(Boolean))],notes:input.notes?.trim()||undefined};
}
// Accept existing room schema; reject corrupt encounter structures rather than
// silently overwriting them with an empty encounter.
export function normalizeEncounter(value:unknown):Encounter{
  if(!value||typeof value!=="object")throw Error("Invalid initiative encounter");
  const s=value as Encounter;
  if(typeof s.id!=="string"||!s.id||typeof s.name!=="string"||!Array.isArray(s.participants))throw Error("Invalid initiative encounter");
  const ids=new Set<string>();
  const participants=s.participants.map(p=>{
    if(!p||typeof p.id!=="string"||!p.id||ids.has(p.id)||typeof p.name!=="string")throw Error("Invalid initiative participant");
    ids.add(p.id);
    return {...p,...normalizeParticipantInput({...p,conditions:Array.isArray(p.conditions)?p.conditions.filter(c=>typeof c==="string"):[],notes:typeof p.notes==="string"?p.notes:undefined}),isActive:p.isActive!==false,isDefeated:p.isDefeated===true,isHiddenFromPlayers:p.isHiddenFromPlayers===true};
  });
  const index=Math.max(0,Math.min(participants.length-1,Math.floor(finite(s.currentTurnIndex))));
  const round=Math.max(1,Math.floor(finite(s.round,1)));
  return {...s,participants,round,currentTurnIndex:canTakeTurn(participants[index])?index:first(participants),hasStarted:s.hasStarted??(round>1||index>0),combatActive:s.combatActive??(participants.length>0)};
}
function retainTurn(s:Encounter,ps:Participant[],fallbackIndex=s.currentTurnIndex):number{
  const id=activeParticipant(s)?.id;
  const retained=ps.findIndex(p=>p.id===id&&canTakeTurn(p));
  if(retained>=0)return retained;
  if(!ps.length)return 0;
  const start=Math.min(Math.max(0,fallbackIndex),ps.length);
  for(let offset=0;offset<ps.length;offset++){const index=(start+offset)%ps.length;if(canTakeTurn(ps[index]))return index;}
  return 0;
}
export function addParticipants(s:Encounter,inputs:Input[],hiddenIds:readonly string[]=[]):Encounter{
  const linked=new Set(s.participants.map(p=>p.sourceItemId).filter(Boolean));
  const added:Participant[]=[];
  for(const input of inputs){
    if(input.sourceItemId&&linked.has(input.sourceItemId))continue;
    if(input.sourceItemId)linked.add(input.sourceItemId);
    const group=input.groupId?[...s.participants,...added].find(p=>p.groupId===input.groupId):undefined;
    const normalized=normalizeParticipantInput(group?{...input,initiative:group.initiative,groupName:group.groupName,dndTieOrder:group.dndTieOrder}:input);
    added.push({...createParticipant(normalized),isHiddenFromPlayers:input.isHiddenFromPlayers===true|| (!!input.sourceItemId&&hiddenIds.includes(input.sourceItemId))});
  }
  if(!added.length)return s;
  const participants=sortParticipantsByInitiative([...s.participants,...added],s.rulesSystem);
  return touchEncounter({...s,participants,currentTurnIndex:isCombatActive(s)&&s.hasStarted?retainTurn(s,participants):first(participants)});
}
export function editParticipant(s:Encounter,id:string,input:Input):Encounter{
  const old=s.participants.find(p=>p.id===id);if(!old)return s;
  const next={...old,...normalizeParticipantInput({...input,groupId:old.groupId,groupName:old.groupName}),sourceItemId:old.sourceItemId,isActive:old.isActive,isHiddenFromPlayers:old.isHiddenFromPlayers,updatedAt:new Date().toISOString()};
  const participants=sortParticipantsByInitiative(s.participants.map(p=>p.id===id?next:p),s.rulesSystem);
  return touchEncounter({...s,participants,currentTurnIndex:isCombatActive(s)&&s.hasStarted?retainTurn(s,participants):first(participants)});
}
// Score changes only touch the latest score; editing notes cannot overwrite a concurrent score.
export function setParticipantInitiative(s:Encounter,id:string,initiative:number):Encounter{
  const p=s.participants.find(p=>p.id===id);
  if(!p||!Number.isFinite(initiative)||p.initiative===initiative)return s;
  if(!p.groupId)return editParticipant(s,id,{...p,initiative});
  const participants=sortParticipantsByInitiative(s.participants.map(member=>member.groupId===p.groupId?{...member,initiative,updatedAt:new Date().toISOString()}:member),s.rulesSystem);
  return touchEncounter({...s,participants,currentTurnIndex:isCombatActive(s)&&s.hasStarted?retainTurn(s,participants):first(participants)});
}
export function editParticipantDetails(s:Encounter,id:string,input:Pick<Input,"name"|"notes"|"dndTieOrder"|"dndZeroPolicy">):Encounter{
  const p=s.participants.find(p=>p.id===id);if(!p)return s;
  if(s.rulesSystem!=="DND5E")return editParticipant(s,id,{...p,name:input.name,notes:input.notes});
  const order=input.dndTieOrder??p.dndTieOrder;
  const policy=input.dndZeroPolicy??p.dndZeroPolicy;
  const participants=sortParticipantsByInitiative(s.participants.map(m=>m.id===id?{...m,name:input.name.trim()||m.name,notes:input.notes?.trim()||undefined,dndTieOrder:order,dndZeroPolicy:policy,updatedAt:new Date().toISOString()}:p.groupId&&m.groupId===p.groupId?{...m,dndTieOrder:order,updatedAt:new Date().toISOString()}:m),s.rulesSystem);
  return touchEncounter({...s,participants,currentTurnIndex:isCombatActive(s)&&s.hasStarted?retainTurn(s,participants):first(participants)});
}
export function setGroupActive(s:Encounter,groupId:string,active:boolean):Encounter{
  const participants=s.participants.map(p=>p.groupId===groupId&&p.isActive!==active?{...p,isActive:active,updatedAt:new Date().toISOString()}:p);
  if(participants.every((p,i)=>p===s.participants[i]))return s;
  return touchEncounter({...s,participants,currentTurnIndex:retainTurn(s,participants)});
}
export function assignParticipantGroup(s:Encounter,input:Input):Encounter{
  const old=s.participants.find(p=>p.sourceItemId&&p.sourceItemId===input.sourceItemId);
  if(!old)return addParticipants(s,[input]);
  const group=s.participants.find(p=>p.groupId&&p.groupId===input.groupId);
  const updated={...old,groupId:input.groupId,groupName:group?.groupName??input.groupName,initiative:group?.initiative??old.initiative,dndTieOrder:group?.dndTieOrder??old.dndTieOrder,isActive:input.isActive!==false,updatedAt:new Date().toISOString()};
  const participants=sortParticipantsByInitiative(s.participants.map(p=>p.id===old.id?updated:p),s.rulesSystem);
  return touchEncounter({...s,participants,currentTurnIndex:isCombatActive(s)&&s.hasStarted?retainTurn(s,participants):first(participants)});
}
export function removeUntrackedParticipants(s:Encounter,untracked:ReadonlySet<string>):Encounter{
  const participants=s.participants.filter(p=>!p.sourceItemId||!untracked.has(p.sourceItemId));
  if(participants.length===s.participants.length)return s;
  return touchEncounter({...s,participants,currentTurnIndex:retainTurn(s,participants)});
}
export function removeParticipant(s:Encounter,id:string):Encounter{
  const index=s.participants.findIndex(p=>p.id===id);if(index<0)return s;
  const participants=s.participants.filter(p=>p.id!==id);
  return touchEncounter({...s,participants,currentTurnIndex:retainTurn(s,participants,index)});
}
export function toggleParticipant(s:Encounter,id:string,field:"isActive"|"isDefeated"|"isHiddenFromPlayers"):Encounter{
  if(!s.participants.some(p=>p.id===id))return s;
  const participants=s.participants.map(p=>p.id===id?{...p,[field]:!p[field],updatedAt:new Date().toISOString()}:p);
  return touchEncounter({...s,participants,currentTurnIndex:retainTurn(s,participants,s.currentTurnIndex+1)});
}
export function sortEncounter(s:Encounter):Encounter{
  const participants=sortParticipantsByInitiative(s.participants,s.rulesSystem);
  const currentTurnIndex=s.hasStarted?retainTurn(s,participants):first(participants);
  if(currentTurnIndex===s.currentTurnIndex&&participants.every((p,i)=>p===s.participants[i]))return s;
  return touchEncounter({...s,participants,currentTurnIndex});
}
export function stepEncounter(s:Encounter,direction:1|-1):Encounter{
  if(!isCombatActive(s))return s;
  const eligible=s.participants.map((p,i)=>canTakeTurn(p)?i:-1).filter(i=>i>=0);
  if(!eligible.length)return s;
  const at=eligible.indexOf(s.currentTurnIndex);
  if(at<0)return touchEncounter({...s,currentTurnIndex:eligible[0],hasStarted:true});
  // At the first turn of round one, previous is a genuine no-op.
  if(direction===-1&&at===0&&s.round===1)return s;
  const wrapped=direction===1?at===eligible.length-1:at===0;
  const index=eligible[(at+direction+eligible.length)%eligible.length];
  return touchEncounter({...s,currentTurnIndex:index,round:s.round+(wrapped?direction:0),hasStarted:true});
}
export function canStep(s:Encounter,direction:1|-1):boolean{
  if(!isCombatActive(s))return false;
  const eligible=s.participants.filter(canTakeTurn);
  if(!eligible.length)return false;
  return direction===1||s.round>1||eligible[0].id!==activeParticipant(s)?.id;
}
export function visibleParticipants(s:Encounter,isGm:boolean):Participant[]{
  return isGm?s.participants:s.participants.filter(p=>p.isActive&&!p.isHiddenFromPlayers).map(p=>({...p,notes:undefined}));
}
export const newEncounter=()=>createEmptyEncounter();

export function startCombat(s:Encounter):Encounter{
  if(isCombatActive(s))return s;
  const fresh=createEmptyEncounter();
  const participants=sortParticipantsByInitiative(s.participants,s.rulesSystem);
  return touchEncounter({...fresh,rulesSystem:s.rulesSystem,participants,combatActive:true,hasStarted:false,currentTurnIndex:first(participants)});
}
export function endCombat(s:Encounter):Encounter{
  if(!isCombatActive(s))return s;
  // isDefeated is refreshed from explicit HP trackers before mutations.
  const participants=sortParticipantsByInitiative(s.participants.filter(p=>!p.isDefeated),s.rulesSystem);
  return touchEncounter({...s,combatActive:false,hasStarted:false,participants,currentTurnIndex:first(participants),round:1});
}
// End only on an actual enemy defeat. Living reserves (even hidden or
// inactive) keep the encounter open. Encounters without enemies are unchanged.
export function finishIfLastEnemyDefeated(previous:Encounter,next:Encounter):Encounter{
 if(!isCombatActive(previous)||!isCombatActive(next)||previous.id!==next.id)return next;
 const enemies=next.participants.filter(p=>normalizeParticipantType(p.type)==="enemy");
 if(!enemies.length||enemies.some(p=>!p.isDefeated))return next;
 const alive=new Set(previous.participants.filter(p=>normalizeParticipantType(p.type)==="enemy"&&!p.isDefeated).map(p=>p.id));
 return enemies.some(p=>alive.has(p.id))?endCombat(next):next;
}
// Native Hide disables only the hidden member, never its entire group.
export function reconcileNativeHidden(s:Encounter,hidden:ReadonlySet<string>):Encounter{
  const participants=s.participants.map(p=>p.isActive&&p.sourceItemId&&hidden.has(p.sourceItemId)?{...p,isActive:false,updatedAt:new Date().toISOString()}:p);
  if(participants.every((p,i)=>p===s.participants[i]))return s;
  return touchEncounter({...s,participants,currentTurnIndex:retainTurn(s,participants,s.currentTurnIndex)});
}
export function reconcileDefeated(s:Encounter,bySource:ReadonlyMap<string,boolean>):Encounter{
  let changed=false;
  const participants=s.participants.map(p=>{
    const defeated=p.sourceItemId?bySource.get(p.sourceItemId):undefined;
    if(defeated===undefined||defeated===p.isDefeated)return p;
    changed=true;return {...p,isDefeated:defeated,updatedAt:new Date().toISOString()};
  });
  if(!changed)return s;
  return touchEncounter({...s,participants,currentTurnIndex:retainTurn(s,participants,s.currentTurnIndex+1)});
}
