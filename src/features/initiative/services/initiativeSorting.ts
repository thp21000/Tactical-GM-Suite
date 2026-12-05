import type { InitiativeParticipant } from "../initiativeTypes";

export function sortParticipantsByInitiative(participants: InitiativeParticipant[]): InitiativeParticipant[] {
  return [...participants].sort((a,b)=>{
    if(a.initiative!==b.initiative)return b.initiative-a.initiative;
    if(a.groupId&&a.groupId===b.groupId)return a.name.localeCompare(b.name,"fr",{sensitivity:"base"})||a.id.localeCompare(b.id);
    const label=(a.groupName??a.name).localeCompare(b.groupName??b.name,"fr",{sensitivity:"base"});
    return label|| (a.groupId??a.id).localeCompare(b.groupId??b.id);
  });
}
