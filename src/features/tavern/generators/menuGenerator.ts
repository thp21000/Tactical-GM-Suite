import {coinCode,COIN_FACTORS} from "../../../core/currency/coins.ts";
import {createTavernItem,tavernEra,formulaCourses,type Tavern,type TavernItem,type TavernCategory,type FormulaCourse} from "../tavernModel.ts";
import {menuData,formulaNames,preferredKinds,preferredThemes,type MenuRecord} from "./menu.ts";
import {comfort} from "./menu.ts";
import {pick,localized,type Language} from "./types.ts";
import {themeFor} from "./context.ts";
const factor={poor:.5,modest:.75,standard:1,luxury:2.5} as const;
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
