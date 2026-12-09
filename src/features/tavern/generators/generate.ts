import {coinCode,COIN_FACTORS} from "../../../core/currency/coins.ts";
import {createTavernItem,tavernEra,formulaCourses,type Tavern,type TavernItem,type TavernCategory,type FormulaCourse} from "../tavernModel.ts";
import {createPerson,createRumor,type PersonRole,type TavernPerson,type TavernRumor} from "../tavernLifeModel.ts";
import {createQuest,type TavernQuest} from "../tavernNpcModel.ts";
import {staffJobs,type StaffJob} from "../tavernStaff.ts";
import {themeData,kindData,standingData,lightingData,sensoryData,themeMottos,comfort,slogan,furnitureData,smellData} from "./establishments.ts";
import {npcData,themeNames,commonNpc,physical,clothing,clothingStanding,eraSecrets} from "./npc.ts";
import {menuData,formulaNames,preferredKinds,preferredThemes,type MenuRecord} from "./menu.ts";
import {rumorData,questData} from "./narrative.ts";
import {pick,localized,type Language,type Gender,type Localized} from "./types.ts";
const themeFor=(place:Tavern)=>place.appearance?.theme??"rustic";
const translateList=(value:Record<Language,readonly string[]>,lang:Language,rng:()=>number)=>pick(value[lang]??value.fr,rng);
const factor={poor:.5,modest:.75,standard:1,luxury:2.5} as const;
export function contextualIdentity(place:Tavern,lang:Language,rng=Math.random){
 const theme=themeData[themeFor(place)],standing=standingData[place.standing],era=tavernEra(place.kind);
 const symbol=pick(theme.symbols,rng),quality=pick(standing.qualities,rng);
 const adjective=lang==="en"?quality[2]:symbol.gender==="f"?quality[1]:quality[0];
 const primary=lang==="en"?adjective+" "+symbol.en:symbol.fr+" "+adjective;
 const alternatives=theme.symbols.filter(s=>s.fr!==symbol.fr);
 const name=alternatives.length&&rng()>.8?primary+" & "+localized(pick(alternatives,rng),lang):primary;
 const subtitle=[translateList(kindData[place.kind],lang,rng),rng()<.65?translateList(themeMottos[themeFor(place)],lang,rng):translateList(slogan[era],lang,rng),localized(standing.tag,lang)].join(" ");
 const description=[translateList(kindData[place.kind],lang,rng),localized(theme.decor,lang),translateList(furnitureData[place.standing],lang,rng),pick(lightingData[era],rng)[lang==="fr"?0:1],translateList(smellData[era],lang,rng),pick(sensoryData[era],rng)[lang==="fr"?0:1],localized(standing.clientele,lang)].join(" ");
 return {name:name.slice(0,100),subtitle:subtitle.slice(0,160),description:description.slice(0,1000)};
}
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
 const appearance=[age+" "+height+", "+build+".",lang==="fr"?"Traits : "+hair+", "+eyes+".":"Features: "+hair+", "+eyes+".",translateList(clothing[era],lang,rng),localized(clothingStanding[place.standing],lang),translateList(physical.detail,lang,rng)].join(" ");
 const staffJob=role==="staff"?(job??pick(staffJobs,rng)):undefined;
 const profession=staffJob?localized(jobLabels[staffJob],lang):pick(data[role==="regular"?"regular":"visitor"][lang==="fr"?0:1].split("|"),rng);
 return {...createPerson(first+" "+surname,id),role,profession,...(staffJob?{staffJob}:{}),personality:one+", "+two,mood:translateList(commonNpc.moods,lang,rng),description:appearance.slice(0,500),secret:pick([...commonNpc.secrets[lang],...eraSecrets[era][lang]],rng)};
}
export function contextualRumor(place:Tavern,lang:Language,rng=Math.random,id:string=crypto.randomUUID()):TavernRumor{
 const row=pick(rumorData[tavernEra(place.kind)],rng);
 return {...createRumor(localized(row.title,lang),id),text:localized(row.text,lang),secret:localized(row.secret,lang),condition:localized(row.condition,lang),endLocation:localized(row.endLocation,lang),truth:row.truth};
}
export function contextualQuest(place:Tavern,lang:Language,rng=Math.random,id:string=crypto.randomUUID()):TavernQuest{
 const row=pick(questData[tavernEra(place.kind)],rng);
 return {...createQuest(localized(row.title,lang),id),objective:localized(row.description,lang),success:localized(row.success,lang),secret:localized(row.secret,lang),reward:localized(row.reward,lang)};
}
function availableRecords(place:Tavern,category:Exclude<TavernCategory,"formula">,course?:Exclude<FormulaCourse,"beverage">){
 const theme=themeFor(place);
 const records=menuData[tavernEra(place.kind)].filter(r=>r.category===category&&(!course||r.course===course)&&(!r.kinds||r.kinds.includes(place.kind))&&(!r.themes||r.themes.includes(theme)));
 return records;
}
function chooseRecord(place:Tavern,rows:readonly MenuRecord[],lang:Language,rng:()=>number,avoid=true){
 const used=new Set(place.items.map(i=>i.name)),unused=avoid?rows.filter(r=>!used.has(localized(r.name,lang))):rows,pool=unused.length?unused:rows;
 const appropriate=pool.filter(r=>place.standing==="poor"?r.copper<=50:place.standing==="luxury"?r.copper>=15:true),eligible=appropriate.length?appropriate:pool;
 const theme=themeFor(place),score=(r:MenuRecord)=>Number(!!(r.themes?.includes(theme)||preferredThemes[theme]?.includes(r.name.fr)))+Number(!!(r.kinds?.includes(place.kind)||preferredKinds[place.kind]?.includes(r.name.fr)));
 const highest=Math.max(...eligible.map(score)),preferred=eligible.filter(r=>score(r)===highest);
 return pick(highest>0&&rng()<.75?preferred:eligible,rng);
}
function price(place:Tavern,copper:number){const coin=coinCode(place.currency);return Math.max(0,Math.round(copper*factor[place.standing]*(coin?100/COIN_FACTORS[coin]:10)));}
export function contextualMenuItem(place:Tavern,category:TavernCategory,lang:Language,rng=Math.random,id:string=crypto.randomUUID()):TavernItem{
 const era=tavernEra(place.kind);
 if(category==="formula"){
  const used=new Set(place.items.filter(i=>i.category==="formula").map(i=>i.name)),names:readonly string[]=formulaNames[era][lang],unused=names.filter(n=>!used.has(n));
  const parts:Partial<Record<FormulaCourse,string>>={};let sum=0;
  for(const course of formulaCourses){
   const cat=course==="beverage"?"drink":"meal";
   const candidates=availableRecords(place,cat,course==="beverage"?undefined:course);
   const existing=place.items.filter(i=>i.available&&i.category===cat&&(course==="beverage"||i.mealCourse===course||(!i.mealCourse&&candidates.some(r=>r.course===course&&(r.name.fr===i.name||r.name.en===i.name)))));
   if(existing.length){const item=pick(existing,rng);parts[course]=item.name;sum+=item.price;}
   else{const fresh=candidates.filter(r=>!place.items.some(i=>i.category===cat&&!i.available&&(i.name===r.name.fr||i.name===r.name.en)));const record=chooseRecord(place,fresh.length?fresh:candidates,lang,rng,false);parts[course]=localized(record.name,lang);sum+=price(place,record.copper);}
  }
  return {...createTavernItem(pick(unused.length?unused:names,rng),category,id),description:lang==="fr"?"Entrée, plat, dessert et boisson.":"Starter, main course, dessert and drink.",formula:parts as Record<FormulaCourse,string>,price:Math.min(100000000,Math.round(sum*.9))};
 }
 const row=chooseRecord(place,availableRecords(place,category),lang,rng);
 return {...createTavernItem(localized(row.name,lang),category,id),description:(localized(row.description,lang)+" "+localized(comfort[place.standing],lang)).slice(0,500),price:price(place,row.copper),...(row.category==="meal"&&row.course?{mealCourse:row.course}:{}),...(row.category==="room"?{roomCapacity:row.capacity??1}:{})};
}
