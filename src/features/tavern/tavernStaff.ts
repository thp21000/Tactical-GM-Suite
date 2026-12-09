import type {TavernPerson} from "./tavernLifeModel.ts";
import type {TavernCategory} from "./tavernModel.ts";
export const staffJobs=["bartender","tavernkeeper","server","sommelier","receptionist","cook","innkeeper","musician"] as const;
export type StaffJob=typeof staffJobs[number];
export const staffTopics=["drinks","meals","menu","lodging","rumors","quests","music","tip"] as const;
export type StaffTopic=typeof staffTopics[number];
const permissions:Record<StaffJob,readonly StaffTopic[]>={
 bartender:["drinks","rumors","quests"],tavernkeeper:["drinks","meals","rumors","quests"],server:["drinks","meals","menu","rumors"],sommelier:["drinks"],receptionist:["lodging"],cook:["meals","drinks"],innkeeper:["drinks","meals","menu","rumors","quests","lodging"],musician:["rumors","music","tip"]
};
const aliases:Record<StaffJob,readonly string[]>={
 bartender:["barman","bartender","barmaid"],tavernkeeper:["tavernier","taverniere","tavernkeeper"],server:["serveur","serveuse","server","waiter","waitress"],sommelier:["sommelier","sommeliere"],receptionist:["receptionniste","receptionist"],cook:["cuisinier","cuisiniere","cook","chef"],innkeeper:["aubergiste","innkeeper"],musician:["musicien","musicienne","musician"]
};
export function staffJobFor(p:Pick<TavernPerson,"role"|"profession"|"staffJob">):StaffJob|undefined{
 if(p.role!=="staff")return;
 if(p.staffJob)return p.staffJob;
 const name=p.profession.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
 return staffJobs.find(job=>aliases[job].includes(name));
}
export function staffCan(p:Pick<TavernPerson,"role"|"profession"|"staffJob">,topic:StaffTopic):boolean{
 if(p.role!=="staff")return topic==="rumors"||topic==="quests";
 const job=staffJobFor(p);
 // Unknown legacy professions retain their previous menu/rumor/quest behavior.
 return job?permissions[job].includes(topic):["menu","rumors","quests"].includes(topic);
}
export function menuCategories(topic:string):readonly TavernCategory[]|undefined{
 switch(topic){case "drinks":return ["drink"];case "meals":return ["meal"];case "menu":return ["meal","drink","formula"];case "lodging":return ["room","service"];default:return;}
}
export function staffProfession(p:TavernPerson,t:(key:string)=>string){const job=staffJobFor(p);return job?t("tavern.job."+job):p.profession;}
