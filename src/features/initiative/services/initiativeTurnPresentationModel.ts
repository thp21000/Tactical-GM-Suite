import type {InitiativeEncounterState,InitiativeParticipant} from "../initiativeTypes";
import {activeParticipant,isCombatActive} from "./initiativeEncounter.ts";

export function initiativeTurnKey(state:InitiativeEncounterState):string|null{
  const p=isCombatActive(state)?activeParticipant(state):undefined;
  return p?JSON.stringify([state.id,state.round,p.id]):null;
}
export function canPresentTurn(p:InitiativeParticipant,isGm:boolean,item:{visible:boolean}|undefined):boolean{
  return p.isActive&&!p.isDefeated&&(isGm||(!p.isHiddenFromPlayers&&(!p.sourceItemId||item?.visible===true)));
}
type Point={x:number;y:number};
export function centeredViewportPosition(position:Point,screenPoint:Point,width:number,height:number):Point{
  return {x:position.x+width/2-screenPoint.x,y:position.y+height/2-screenPoint.y};
}
