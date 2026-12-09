import {normalizeNpcToken,normalizeQuests,type NpcToken,type TavernQuest} from "./tavernNpcModel.ts";
import {normalizeContests,MAX_ROOM_CONTESTS,type Contest} from "./tavernGameModel.ts";
import {normalizeEvents,publicEventsForRows,MAX_ROOM_EVENTS,type TavernEvent} from "./tavernEventModel.ts";
import {staffJobs,type StaffJob} from "./tavernStaff.ts";
export const personRoles=["staff","regular","visitor"] as const;
export const crowds=["empty","quiet","lively","full"] as const;
export const truths=["true","partial","false","unknown"] as const;
export type PersonRole=typeof personRoles[number];
export type Crowd=typeof crowds[number];
export type Truth=typeof truths[number];
export type TavernPerson={id:string;name:string;role:PersonRole;profession:string;staffJob?:StaffJob;personality:string;mood:string;description:string;secret:string;present:boolean;token?:NpcToken;quests?:TavernQuest[]};
export type TavernRumor={id:string;title:string;text:string;source:string;reference?:string;pages?:string;condition?:string;endLocation?:string;truth:Truth;secret:string;shared:boolean;personId?:string;dialogue?:boolean};
export type PublicRumor=Pick<TavernRumor,"id"|"title"|"text"|"source">;
export type TavernLifeEntry={tavernId:string;crowd:Crowd;people:TavernPerson[];rumors:TavernRumor[];events?:TavernEvent[];contests?:Contest[]};
export type LifeRegister={version:1;establishments:TavernLifeEntry[]};
export const MAX_PEOPLE=60,MAX_RUMORS=40,MAX_PUBLIC_RUMORS=12,MAX_LIFE_ENTRIES=250;
export const lifeStorageKey=(roomId:string)=>"fr.quentin.tactical-gm-suite/tavern-life/"+roomId;
export const emptyLifeRegister=():LifeRegister=>({version:1,establishments:[]});
export const emptyLife=(tavernId:string):TavernLifeEntry=>({tavernId,crowd:"quiet",people:[],rumors:[]});
export const createPerson=(name:string,id:string=crypto.randomUUID()):TavernPerson=>({id,name,role:"visitor",profession:"",personality:"",mood:"",description:"",secret:"",present:true});
export const createRumor=(title:string,id:string=crypto.randomUUID()):TavernRumor=>({id,title,text:"",source:"",truth:"unknown",secret:"",shared:false});
const rec=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=="object"||Array.isArray(v))throw Error("invalid");return v as Record<string,unknown>;};
const str=(v:unknown,max:number,required=false)=>{if(typeof v!=="string"||v.length>max||required&&!v.trim())throw Error("invalid");return v.trim();};
const id=(v:unknown)=>{const s=str(v,80,true);if(!/^[a-zA-Z0-9_-]+$/.test(s)||["__proto__","constructor","prototype"].includes(s))throw Error("invalid");return s;};
const bool=(v:unknown)=>{if(typeof v!=="boolean")throw Error("invalid");return v;};
const choice=<T extends string>(v:unknown,values:readonly T[]):T=>{if(!values.includes(v as T))throw Error("invalid");return v as T;};
const array=(v:unknown,max:number):unknown[]=>{if(!Array.isArray(v)||v.length>max)throw Error("invalid");return v;};
const unique=(ids:string[])=>{if(new Set(ids).size!==ids.length)throw Error("invalid");};
function person(raw:unknown):TavernPerson{
 const p=rec(raw),role=choice(p.role,personRoles),token=p.token===undefined?undefined:normalizeNpcToken(p.token);if(token?.kind==="preset"&&token.role!==role||p.staffJob!==undefined&&role!=="staff")throw Error("invalid");return {id:id(p.id),name:str(p.name,100,true),role,profession:str(p.profession,100),...(p.staffJob===undefined?{}:{staffJob:choice(p.staffJob,staffJobs)}),personality:str(p.personality,160),mood:str(p.mood,100),description:str(p.description,500),secret:str(p.secret,600),present:bool(p.present),...(token===undefined?{}:{token}),...(p.quests===undefined?{}:{quests:normalizeQuests(p.quests)})};
}
function rumor(raw:unknown):TavernRumor{
 const r=rec(raw);return {id:id(r.id),title:str(r.title,120,true),text:str(r.text,600,true),source:str(r.source??"",120),...(r.reference===undefined?{}:{reference:str(r.reference,160)}),...(r.pages===undefined?{}:{pages:str(r.pages,160)}),...(r.condition===undefined?{}:{condition:str(r.condition,600)}),...(r.endLocation===undefined?{}:{endLocation:str(r.endLocation,300)}),truth:choice(r.truth,truths),secret:str(r.secret,600),shared:bool(r.shared),...(r.personId===undefined?{}:{personId:id(r.personId)}),...(r.dialogue===undefined?{}:{dialogue:bool(r.dialogue)})};
}
export function normalizeLifeRegister(raw:unknown):LifeRegister{
 const data=rec(raw);if(data.version!==1)throw Error("invalid");
 let total=0,eventTotal=0,contestTotal=0;
 const establishments=array(data.establishments,30).map(raw=>{
  const e=rec(raw),people=array(e.people,MAX_PEOPLE).map(person),rumors=array(e.rumors,MAX_RUMORS).map(rumor);
  unique(people.map(p=>p.id));unique(rumors.map(r=>r.id));if(rumors.some(r=>r.personId&&!people.some(p=>p.id===r.personId)))throw Error("invalid");total+=people.length+rumors.length;
  if(rumors.filter(r=>r.shared).length>MAX_PUBLIC_RUMORS||total>MAX_LIFE_ENTRIES)throw Error("invalid");
  const events=e.events===undefined?[]:normalizeEvents(e.events);eventTotal+=events.length;if(eventTotal>MAX_ROOM_EVENTS)throw Error("invalid");
  const contests=e.contests===undefined?[]:normalizeContests(e.contests);contestTotal+=contests.length;if(contestTotal>MAX_ROOM_CONTESTS)throw Error("invalid");
  return {tavernId:id(e.tavernId),crowd:choice(e.crowd,crowds),people,rumors,...(events.length?{events}:{}),...(contests.length?{contests}:{})};
 });
 unique(establishments.map(e=>e.tavernId));return {version:1,establishments};
}
export function normalizePublicRumors(raw:unknown):PublicRumor[]{
 const rows=array(raw,MAX_PUBLIC_RUMORS).map(v=>{const r=rec(v);return {id:id(r.id),title:str(r.title,120,true),text:str(r.text,600,true),source:str(r.source,120)};});
 unique(rows.map(r=>r.id));return rows;
}
// Explicit allowlist. Never serialize the private register itself.
export function publicRumorsFor(reg:LifeRegister,tavernId:string):PublicRumor[]{
 const entry=reg.establishments.find(e=>e.tavernId===tavernId);
 return normalizePublicRumors((entry?.rumors??[]).filter(r=>r.shared).map(({id,title,text,source,personId})=>({id,title,text,source:personId?(entry?.people.find(p=>p.id===personId)?.name??""):source})));
}
const pick=<T>(values:readonly T[],rng:()=>number)=>values[Math.min(values.length-1,Math.max(0,Math.floor(rng()*values.length)))];
type Translate=(key:string)=>string;
export function generatePerson(t:Translate,rng=Math.random,uid:string=crypto.randomUUID()):TavernPerson{
 const get=(key:string)=>pick(t("tavern.gen."+key).split("|"),rng);
 return {...createPerson(get("names")+" "+get("surnames"),uid),profession:get("professions"),personality:get("personalities"),mood:get("moods"),description:get("physicalBuild")+" "+get("physicalClothes")+" "+get("physicalDetail"),secret:get("secrets")};
}
export function generateRumor(t:Translate,rng=Math.random,uid:string=crypto.randomUUID()):TavernRumor{
 const n=pick([0,1,2,3,4,5,6,7],rng),key="tavern.gen.rumor."+n;
 return {...createRumor(t(key+".title"),uid),text:t(key+".text"),truth:pick(truths,rng),secret:t("tavern.gen.rumorNote")};
}

export function publicEventsFor(reg:LifeRegister,tavernId:string){return publicEventsForRows(reg.establishments.find(e=>e.tavernId===tavernId)?.events??[]);}
