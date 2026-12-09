import {coinCode,COIN_FACTORS} from "../../core/currency/coins.ts";
import {createTavernItem,lodgingKinds,tavernEra,formulaCourses,type Tavern,type TavernCategory} from "./tavernModel.ts";
import {createPerson,generatePerson,type PersonRole,type TavernPerson,type TavernLifeEntry} from "./tavernLifeModel.ts";
import {staffJobs,type StaffJob} from "./tavernStaff.ts";
import {defaultAppearance} from "./tavernMediaModel.ts";
type T=(key:string)=>string;
const pick=(s:string,rng:()=>number)=>{const list=s.split("|");return list[Math.max(0,Math.min(list.length-1,Math.floor(rng()*list.length)))];};
export function generateIdentity(tavern:Tavern,t:T,rng=Math.random):Pick<Tavern,"name"|"subtitle"|"description">{
 const theme=(tavern.appearance??defaultAppearance()).theme,symbol=pick(t("tavern.gen.place.style."+theme),rng),quality=pick(t("tavern.gen.place.standing."+tavern.standing),rng);
 const name=t("tavern.gen.place.name").replace("{symbol}",symbol).replace("{quality}",quality);
 const subtitle=[pick(t("tavern.gen.place.tag."+tavern.kind),rng),pick(t("tavern.gen.place.tag."+tavern.standing),rng),pick(t("tavern.gen.place.tag."+theme),rng)].join(" ");
 const description=[pick(t("tavern.gen.place.tag."+tavern.kind),rng),pick(t("tavern.gen.place.decor."+theme),rng),pick(t("tavern.gen.place.clientele."+tavern.standing),rng)].join(" ");
 return {name:name.slice(0,100),subtitle:subtitle.slice(0,160),description:description.slice(0,1000)};
}
export function generateRolePerson(role:PersonRole,t:T,rng=Math.random,id:string=crypto.randomUUID()):TavernPerson{
 const p=generatePerson(t,rng,id);
 if(role==="staff"){const jobs:readonly StaffJob[]=["innkeeper",...staffJobs.filter(j=>j!=="innkeeper")];const staffJob=jobs[Math.max(0,Math.min(jobs.length-1,Math.floor(rng()*jobs.length)))];return {...p,role,staffJob,profession:t("tavern.job."+staffJob)};}
 return {...p,role,profession:role==="visitor"?p.profession:pick(t("tavern.gen."+role),rng)};
}
export function newRolePerson(role:PersonRole,t:T){return {...createPerson(t("tavern.newPerson")),role,...(role==="staff"?{staffJob:"innkeeper" as const,profession:t("tavern.job.innkeeper")}:{})};}
export function generateMenu(tavern:Tavern,t:T){
 const era=tavernEra(tavern.kind),factor={poor:.5,modest:.75,standard:1,luxury:2.5}[tavern.standing];
 const entries:[TavernCategory,string,number][]=[["meal","stew",500],["meal","board",300],["drink","ale",200],["drink","juice",100],["room","dorm",500],["room","room",1500],["service","bath",300],["service","stable",200]];
 return entries.filter(([cat,key])=>lodgingKinds.includes(tavern.kind)||(cat!=="room"&&key!=="bath"&&key!=="stable")).map(([category,key,price])=>({...createTavernItem(t(era==="fantasy"?"tavern.sample."+key:"tavern.gen.item."+era+"."+key),category),description:t(era==="fantasy"?"tavern.sample."+key+"Desc":"tavern.gen.item."+era+".desc"),price:Math.round(price*factor*(coinCode(tavern.currency)?10/COIN_FACTORS[coinCode(tavern.currency)!]:1)),...(category==="room"?{roomCapacity:key==="dorm"?6:4}:{})}));
}
export function removeNpc(entry:TavernLifeEntry,id:string):TavernLifeEntry{
 return {...entry,people:entry.people.filter(p=>p.id!==id),rumors:entry.rumors.map(r=>{if(r.personId!==id)return r;const {personId,...rest}=r;void personId;return rest;})};
}

/** Generate one item, never replace existing entries. Prefer unused names. */
export function generateMenuItem(tavern:Tavern,category:TavernCategory,t:T,rng=Math.random,uid=crypto.randomUUID()){
 const era=tavernEra(tavern.kind),factor={poor:.5,modest:.75,standard:1,luxury:2.5}[tavern.standing];
 const choose=(s:string)=>pick(s,rng);
 const price=(n:number)=>Math.round(n*factor*(coinCode(tavern.currency)?10/COIN_FACTORS[coinCode(tavern.currency)!]:1));
 const names=t("tavern.gen.single."+era+"."+category).split("|"),used=new Set(tavern.items.filter(i=>i.category===category).map(i=>i.name));
 const unused=names.filter(n=>!used.has(n)),pool=unused.length?unused:names;
 const name=choose(pool.join("|"));
 const item={...createTavernItem(name,category,uid),description:t("tavern.gen.single.desc."+category),price:price(({meal:500,drink:200,room:1500,service:300,formula:1000})[category])};
 if(category==="formula")return {...item,formula:Object.fromEntries(formulaCourses.map(course=>[course,choose(t("tavern.gen.course."+era+"."+course))])) as NonNullable<typeof item.formula>};
 return item;
}
