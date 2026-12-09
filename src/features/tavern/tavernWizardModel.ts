import {createPerson,type PersonRole,type TavernLifeEntry} from "./tavernLifeModel.ts";
type T=(key:string)=>string;
export function newRolePerson(role:PersonRole,t:T){return {...createPerson(t("tavern.newPerson")),role,...(role==="staff"?{staffJob:"innkeeper" as const,profession:t("tavern.job.innkeeper")}:{})};}
export function removeNpc(entry:TavernLifeEntry,id:string):TavernLifeEntry{
 return {...entry,people:entry.people.filter(p=>p.id!==id),rumors:entry.rumors.map(r=>{if(r.personId!==id)return r;const {personId,...rest}=r;void personId;return rest;})};
}
