import {tavernEra,type Tavern} from "../tavernModel.ts";
import {createPerson,type PersonRole,type TavernPerson} from "../tavernLifeModel.ts";
import {staffJobs,type StaffJob} from "../tavernStaff.ts";
import {npcData,themeNames,commonNpc,physical,clothing,clothingStanding,eraSecrets} from "./npc.ts";
import {pick,localized,type Language,type Gender,type Localized} from "./types.ts";
import {themeFor,translateList} from "./context.ts";
const jobLabels:Record<StaffJob,Localized>={
 bartender:{fr:"Barman",en:"Bartender"},tavernkeeper:{fr:"Tavernier",en:"Tavernkeeper"},server:{fr:"Serveur",en:"Server"},sommelier:{fr:"Sommelier",en:"Sommelier"},receptionist:{fr:"Réceptionniste",en:"Receptionist"},cook:{fr:"Cuisinier",en:"Cook"},innkeeper:{fr:"Aubergiste",en:"Innkeeper"},musician:{fr:"Musicien",en:"Musician"}
};
export function contextualPerson(place:Tavern,role:PersonRole,lang:Language,gender:Gender="random",rng=Math.random,id:string=crypto.randomUUID(),job?:StaffJob):TavernPerson{
 const era=tavernEra(place.kind),data=npcData[era],g=gender==="random"?pick(["male","female","neutral"] as const,rng):gender;
 const named=themeNames[themeFor(place)],specific=g==="neutral"?undefined:named?.[g==="male"?0:1];
 const first=pick((specific&&rng()<.65?specific:data[g]).split("|"),rng);
 const surname=pick((lang==="fr"?data.surname:data.surnameEN).split("|"),rng);
 const traits:readonly string[]=commonNpc.personalities[lang],one=pick(traits,rng);
 const opposed=[["Bavard","Réservé"],["Prudent","Impulsif"],["Généreux","Rancunier"],["Méfiant","Curieux"],["Talkative","Reserved"],["Cautious","Impulsive"],["Generous","Resentful"],["Suspicious","Curious"]];
 const two=pick(traits.filter(x=>x!==one&&!opposed.some(pair=>pair.includes(one)&&pair.includes(x))),rng);
 const age=translateList(physical.age,lang,rng),height=translateList(physical.height,lang,rng),build=translateList(physical.build,lang,rng),hair=translateList(physical.hair,lang,rng),eyes=translateList(physical.eyes,lang,rng);
 const appearance=[age+" "+height+", "+build+".",lang==="fr"?"Traits : "+hair+", "+eyes+".":"Features: "+hair+", "+eyes+".",translateList(clothing[era],lang,rng),localized(clothingStanding[place.standing],lang),pick(physical.detail[lang].filter((_,i)=>i!==0||hair===physical.hair[lang][1]).filter(x=>hair!==physical.hair[lang][3]||x!==physical.detail[lang][4]),rng)].join(" ");
 const staffJob=role==="staff"?(job??pick(staffJobs,rng)):undefined;
 const profession=staffJob?localized(jobLabels[staffJob],lang):pick(data[role==="regular"?"regular":"visitor"][lang==="fr"?0:1].split("|"),rng);
 return {...createPerson(first+" "+surname,id),role,profession,generatorGender:g,...(staffJob?{staffJob}:{}),personality:one+", "+two,mood:translateList(commonNpc.moods,lang,rng),description:appearance.slice(0,500),secret:pick([...commonNpc.secrets[lang],...eraSecrets[era][lang]],rng)};
}
