import type {InitiativeEncounterState} from "../initiativeTypes";
import {normalizeEncounter} from "./initiativeEncounter.ts";
// Legacy room records have no scene ID. The only safe attribution is a
// matching source item. Never copy a foreign token or an ambiguous manual
// participant into a new scene. Preserve the original legacy payload.
export function legacyEncounterForScene(state:InitiativeEncounterState,ids:ReadonlySet<string>):InitiativeEncounterState|undefined{
 const linked=state.participants.filter(p=>p.sourceItemId);
 const matching=linked.filter(p=>ids.has(p.sourceItemId!));
 if(!matching.length)return undefined;
 if(matching.length===linked.length)return state;
 // A room-spanning encounter has no well-defined active turn per scene.
 // Preserve participant data but reset combat and temporary range controls.
 return normalizeEncounter({...state,id:state.id+"-scene-"+matching.map(p=>p.id).sort()[0],participants:matching,combatActive:false,hasStarted:false,round:1,currentTurnIndex:0,turnRange:undefined});
}
