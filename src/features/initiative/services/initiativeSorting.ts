import type { InitiativeParticipant } from "../initiativeTypes";
export function sortParticipantsByInitiative(participants:InitiativeParticipant[],system:string="PF2E"):InitiativeParticipant[]{
 const groupOrder=new Map<string,number>();
 if(system==="DND5E")for(const p of participants)if(p.groupId&&!groupOrder.has(p.groupId))groupOrder.set(p.groupId,p.dndTieOrder??0);
 const priority=(p:InitiativeParticipant)=>p.groupId?groupOrder.get(p.groupId)??0:p.dndTieOrder??0;
 return [...participants].sort((a,b)=>{
  if(a.initiative!==b.initiative)return b.initiative-a.initiative;
  if(a.groupId&&a.groupId===b.groupId)return a.name.localeCompare(b.name,"fr",{sensitivity:"base"})||a.id.localeCompare(b.id);
  if(system==="DND5E"&&priority(a)!==priority(b))return priority(b)-priority(a);
  const label=(a.groupName??a.name).localeCompare(b.groupName??b.name,"fr",{sensitivity:"base"});
  return label||(a.groupId??a.id).localeCompare(b.groupId??b.id);
 });
}
