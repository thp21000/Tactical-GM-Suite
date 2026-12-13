import {coinCode,COIN_FACTORS} from "../../../core/currency/coins.ts";
import {createTavernItem,tavernEra,formulaCourses,type Tavern,type TavernItem,type TavernCategory,type FormulaCourse} from "../tavernModel.ts";
import {menuData,formulaNames,formulaIds,preferredKinds,preferredThemes,type MenuRecord} from "./menu.ts";
import {comfort} from "./menu.ts";
import {generatedResult,combineFormulaResult} from "./itemResults.ts";
import type {TavernResult} from "../tavernModel.ts";
import {pick,weightedPick,localized,type Language} from "./types.ts";
import {themeFor} from "./context.ts";
const factor={poor:.5,modest:.75,standard:1,luxury:2.5} as const;
function availableRecords(place:Tavern,category:Exclude<TavernCategory,"formula">,course?:Exclude<FormulaCourse,"beverage">){
 const theme=themeFor(place);
 const records=menuData[tavernEra(place.kind)].filter(r=>r.category===category&&(!r.standings||r.standings.includes(place.standing))&&(!course||r.course===course)&&(!r.kinds||r.kinds.includes(place.kind))&&(!r.themes||r.themes.includes(theme)));
 return records;
}
function chooseRecord(place:Tavern,rows:readonly MenuRecord[],rng:()=>number,avoid=true){
 const unused=avoid?rows.filter(r=>!place.items.some(i=>i.generatorId===r.id||i.name===r.name.fr||i.name===r.name.en)):rows;
 if(!unused.length)throw Error("generatorExhausted");const pool=unused;
 const appropriate=pool.filter(r=>place.standing==="poor"?r.copper<=50:place.standing==="luxury"?r.copper>=15:true),eligible=appropriate.length?appropriate:pool;
 const theme=themeFor(place),score=(r:MenuRecord)=>Number(!!r.standings?.includes(place.standing))+Number(!!(r.themes?.includes(theme)||preferredThemes[theme]?.includes(r.id)))+Number(!!(r.kinds?.includes(place.kind)||preferredKinds[place.kind]?.includes(r.id)));
 return weightedPick(eligible,r=>1+3*score(r),rng);
}
function price(place:Tavern,copper:number){const coin=coinCode(place.currency),economy=place.economy;return Math.min(100000000,Math.max(0,Math.round(copper*factor[place.standing]*(economy?.priceMultiplier??1)*(coin?100/COIN_FACTORS[coin]:economy?.customHundredthsPerCopper??10))));}
export function contextualMenuItem(place:Tavern,category:TavernCategory,lang:Language,rng=Math.random,id:string=crypto.randomUUID()):TavernItem{
 place={...place,items:place.items.filter(i=>i.id!==id)};
 const era=tavernEra(place.kind);
 if(category==="formula"){
  const unused=formulaIds[era].map((id,index)=>({id,name:formulaNames[era][lang][index],fr:formulaNames[era].fr[index],en:formulaNames[era].en[index]})).filter(row=>!place.items.some(i=>i.category==="formula"&&(i.generatorId===row.id||i.name===row.fr||i.name===row.en)));
  if(!unused.length)throw Error("generatorExhausted");
  const parts:Partial<Record<FormulaCourse,string>>={},refs:Partial<Record<FormulaCourse,string>>={};let sum=0;let drinkResult:TavernResult|undefined;
  for(const course of formulaCourses){
   const cat=course==="beverage"?"drink":"meal";
   const candidates=availableRecords(place,cat,course==="beverage"?undefined:course);
   const existing=place.items.filter(i=>i.available&&i.stock!==0&&i.category===cat&&(course==="beverage"||i.mealCourse===course||(!i.mealCourse&&candidates.some(r=>r.course===course&&(r.name.fr===i.name||r.name.en===i.name)))));
   if(existing.length){const item=pick(existing,rng);parts[course]=item.name;refs[course]=item.id;sum+=item.price;if(course==="beverage")drinkResult=item.result??(item.generatorId?generatedResult(item.generatorId,"drink",lang):undefined);}
   else{const fresh=candidates.filter(r=>!place.items.some(i=>i.category===cat&&(!i.available||i.stock===0)&&(i.generatorId===r.id||i.name===r.name.fr||i.name===r.name.en)));if(!fresh.length)throw Error("generatorUnavailable");const record=chooseRecord(place,fresh,rng,false);parts[course]=localized(record.name,lang);sum+=price(place,record.copper);if(course==="beverage")drinkResult=generatedResult(record.id,"drink",lang);}
  }
  const row=pick(unused,rng);return {...createTavernItem(row.name,category,id),generatorId:row.id,result:combineFormulaResult(generatedResult(row.id,"formula",lang)!,drinkResult),description:lang==="fr"?"Entrée, plat, dessert et boisson.":"Starter, main course, dessert and drink.",formula:parts as Record<FormulaCourse,string>,...(Object.keys(refs).length?{formulaRefs:refs}:{}),price:Math.min(100000000,Math.round(sum*(1-(place.economy?.formulaDiscount??10)/100)))};
 }
 const row=chooseRecord(place,availableRecords(place,category),rng);
 return {...createTavernItem(localized(row.name,lang),category,id),generatorId:row.id,...(category==="room"?{}:{result:generatedResult(row.id,category,lang)}),description:(localized(row.description,lang)+" "+localized(comfort[place.standing],lang)).slice(0,500),price:price(place,row.copper),...(row.category==="meal"&&row.course?{mealCourse:row.course}:{}),...(row.category==="room"?{roomCapacity:row.capacity??1,roomCount:1,roomBilling:row.id.includes("dorm")||row.id.includes("shared")||row.id.includes("collective")||row.id.includes("stable-straw")?"guest" as const:"room" as const}:{})};
}
