import {coinCode,COIN_FACTORS,coinLabel} from "../../core/currency/coins.ts";
import {normalizeAppearance,normalizeAmbience,type TavernAppearance,type TavernAmbience} from "./tavernMediaModel.ts";
export const categories=["meal","drink","room","service","formula"] as const;
export type TavernCategory=typeof categories[number];
export const eras=["fantasy","modern","scifi","postapo"] as const;
export type TavernEra=typeof eras[number];
// Keep the old relay identifier readable without offering it for new establishments.
const kindsByEra={
 fantasy:["tavern","inn","potion-bar","brewery","nomad-camp"],
 modern:["bar","restaurant","food-truck","fast-food","pmu","pub","hotel"],
 scifi:["station-tavern","cantina","space-bar","orbital-restaurant","orbital-diner","stand","oxygen-bar","mess","pod-hotel","orbital-relay"],
 postapo:["wreck-bar","fortified-gas-station","trading-post","shelter-canteen","relay-camp"],
} as const;
export const kinds=[...kindsByEra.fantasy,...kindsByEra.modern,...kindsByEra.scifi,...kindsByEra.postapo,"relay"] as const;
export type TavernKind=typeof kinds[number];
export function kindsForEra(era:TavernEra,includeLegacy=false):readonly TavernKind[]{
 return era==="fantasy"&&includeLegacy?[...kindsByEra.fantasy,"relay"]:kindsByEra[era];
}
export function tavernEra(kind:TavernKind):TavernEra{
 return eras.find(era=>kindsForEra(era,true).includes(kind))!;
}
export const standings=["poor","modest","standard","luxury"] as const;
export const lodgingKinds:readonly TavernKind[]=["inn","relay","hotel","pod-hotel","orbital-relay"];
export const formulaCourses=["starter","main","dessert","beverage"] as const;
export type FormulaCourse=typeof formulaCourses[number];
export type TavernEconomy={priceMultiplier:number;customHundredthsPerCopper:number;formulaDiscount:number};
export const defaultEconomy=():TavernEconomy=>({priceMultiplier:1,customHundredthsPerCopper:10,formulaDiscount:10});
export type TavernResult=Record<"PF2E"|"DND5E"|"GENERIC",string>;
export type TavernItem={result?:TavernResult;stock?:number;generatorId?:string;formulaRefs?:Partial<Record<FormulaCourse,string>>;id:string;name:string;description:string;category:TavernCategory;price:number;available:boolean;roomCapacity?:number;roomCount?:number;roomBilling?:"room"|"guest";mealsIncluded?:number;mealCourse?:Exclude<FormulaCourse,"beverage">;formula?:Record<FormulaCourse,string>};
export type Tavern={id:string;name:string;subtitle:string;owner:string;description:string;kind:TavernKind;standing:typeof standings[number];currency:string;items:TavernItem[];economy?:TavernEconomy;appearance?:TavernAppearance;ambience?:TavernAmbience};
export type TavernLibrary={version:1;establishments:Tavern[]};
export const MAX_ESTABLISHMENTS=30,MAX_ITEMS=80;
export const tavernStorageKey=(roomId:string)=>"fr.quentin.tactical-gm-suite/tavern-library/"+roomId;
export const emptyTavernLibrary=():TavernLibrary=>({version:1,establishments:[]});
// Persisted IDs can be legacy strings as well as newly generated UUIDs.
const id=():string=>crypto.randomUUID();
export function createTavern(name:string,currency:string,uid:string=id()):Tavern{return {id:uid,name,subtitle:"",owner:"",description:"",kind:"inn",standing:"standard",currency,items:[]};}
export function createTavernItem(name:string,category:TavernCategory,uid:string=id()):TavernItem{return {id:uid,name,description:"",category,price:0,available:true,...(category==="room"?{roomCapacity:1}:category==="formula"?{formula:{starter:"",main:"",dessert:"",beverage:""}}:{})};}
const obj=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=="object"||Array.isArray(v))throw Error("invalid");return v as Record<string,unknown>;};
const str=(v:unknown,max:number,required=false):string=>{if(typeof v!=="string"||v.length>max||required&&!v.trim())throw Error("invalid");return v.trim();};
const choice=<T extends string>(v:unknown,values:readonly T[]):T=>{if(!values.includes(v as T))throw Error("invalid");return v as T;};
const validId=(v:unknown)=>{const s=str(v,80,true);if(!/^[a-zA-Z0-9_-]+$/.test(s)||["__proto__","constructor","prototype"].includes(s))throw Error("invalid");return s;};
const unique=<T extends {id:string}>(values:T[]):T[]=>{if(new Set(values.map(v=>v.id)).size!==values.length)throw Error("invalid");return values;};
function normalizeEconomy(raw:unknown):TavernEconomy{
 const e=obj(raw);const number=(v:unknown,min:number,max:number)=>{if(typeof v!=="number"||!Number.isFinite(v)||v<min||v>max)throw Error("invalid");return v;};
 return {priceMultiplier:number(e.priceMultiplier,.01,100),customHundredthsPerCopper:number(e.customHundredthsPerCopper,.01,100000),formulaDiscount:number(e.formulaDiscount,0,100)};
}
export function normalizeTavernResult(raw:unknown):TavernResult{const r=obj(raw);return {PF2E:str(r.PF2E,1000),DND5E:str(r.DND5E,1000),GENERIC:str(r.GENERIC,1000)};}
export function normalizeTavernLibrary(raw:unknown):TavernLibrary{
 const lib=obj(raw);if(lib.version!==1||!Array.isArray(lib.establishments)||lib.establishments.length>MAX_ESTABLISHMENTS)throw Error("invalid");
 return {version:1,establishments:unique(lib.establishments.map(value=>{
  const t=obj(value);if(!Array.isArray(t.items)||t.items.length>MAX_ITEMS)throw Error("invalid");
  return {id:validId(t.id),name:str(t.name,100,true),subtitle:str(t.subtitle,160),owner:str(t.owner,100),description:str(t.description,1000),kind:choice(t.kind,kinds),standing:choice(t.standing,standings),currency:str(t.currency,12,true),...(t.economy===undefined?{}:{economy:normalizeEconomy(t.economy)}),...(t.appearance===undefined?{}:{appearance:normalizeAppearance(t.appearance)}),...(t.ambience===undefined?{}:{ambience:normalizeAmbience(t.ambience)}),items:unique(t.items.map(value=>{
   const i=obj(value);if(typeof i.price!=="number"||!Number.isSafeInteger(i.price)||i.price<0||i.price>100000000||typeof i.available!=="boolean")throw Error("invalid");
   const category=choice(i.category,categories);
   if(i.stock!==undefined&&(category==="room"||typeof i.stock!=="number"||!Number.isSafeInteger(i.stock)||i.stock<0||i.stock>99999))throw Error("invalid");
   const formula=category==="formula"?obj(i.formula):undefined;
   const refs:Partial<Record<FormulaCourse,string>>={};if(category==="formula"&&i.formulaRefs!==undefined){const source=obj(i.formulaRefs);for(const course of formulaCourses)if(source[course]!==undefined)refs[course]=validId(source[course]);}
   const mealCourse=category==="meal"&&i.mealCourse!==undefined?choice(i.mealCourse,["starter","main","dessert"] as const):undefined;
   if(category==="room"&&i.roomCapacity!==undefined&&(typeof i.roomCapacity!=="number"||!Number.isInteger(i.roomCapacity)||i.roomCapacity<1||i.roomCapacity>99))throw Error("invalid");
   if(category==="room"&&((i.roomCount===undefined)!==(i.roomBilling===undefined)||i.roomCount!==undefined&&(typeof i.roomCount!=="number"||!Number.isInteger(i.roomCount)||i.roomCount<1||i.roomCount>99)||i.roomBilling!==undefined&&i.roomBilling!=="room"&&i.roomBilling!=="guest"))throw Error("invalid");
   if(category==="room"&&i.mealsIncluded!==undefined&&(typeof i.mealsIncluded!=="number"||!Number.isInteger(i.mealsIncluded)||i.mealsIncluded<0||i.mealsIncluded>10))throw Error("invalid");
   return {id:validId(i.id),name:str(i.name,100,true),description:str(i.description,500),category,price:i.price,available:i.available,...(category==="room"||i.result===undefined?{}:{result:normalizeTavernResult(i.result)}),...(i.stock===undefined?{}:{stock:i.stock as number}),...(i.generatorId===undefined?{}:{generatorId:validId(i.generatorId)}),...(Object.keys(refs).length?{formulaRefs:refs}:{}),...(mealCourse?{mealCourse}:{}),...(formula?{formula:{starter:str(formula.starter,120,true),main:str(formula.main,120,true),dessert:str(formula.dessert,120,true),beverage:str(formula.beverage,120,true)}}:{}),...(category==="room"?{roomCapacity:(i.roomCapacity as number|undefined)??1,...(i.roomCount===undefined?{}:{roomCount:i.roomCount as number,roomBilling:i.roomBilling as "room"|"guest"}),...(i.mealsIncluded?{mealsIncluded:i.mealsIncluded as number}:{})}:{})};
  }))};
 }))};
}
// Prices stored as integer hundredths; avoid floating-point accumulation.
export function billTotal(items:readonly TavernItem[],cart:Readonly<Record<string,number>>):number{
 return items.reduce((total,i)=>{const n=cart[i.id];return total+(i.available&&Number.isInteger(n)&&n>=1&&n<=99?i.price*n:0);},0);
}
const priceFormatters=new Map<string,Intl.NumberFormat>();
function priceFormatter(language:string){let f=priceFormatters.get(language);if(!f){f=new Intl.NumberFormat(language,{maximumFractionDigits:4});if(priceFormatters.size>=8)priceFormatters.delete(priceFormatters.keys().next().value!);priceFormatters.set(language,f);}return f;}
export function formatTavernPrice(price:number,currency:string,language:string){const code=coinCode(currency),formatter=priceFormatter(language);const format=(n:number)=>formatter.format(n);if(!code)return format(price/100)+" "+currency;const copper=price*COIN_FACTORS[code]/100;const units=["pp","po",...(code==="pe"?["pe"]:[]),"pa","pc"] as const;let remainder=copper;const parts:string[]=[];for(const unit of units){const factor=COIN_FACTORS[unit as keyof typeof COIN_FACTORS],n=unit==="pc"?Number(remainder.toFixed(4)):Math.floor((remainder+1e-8)/factor);if(n>0){parts.push(format(n)+" "+coinLabel(unit as keyof typeof COIN_FACTORS,language));remainder-=n*factor;}}return parts.join(" ")||"0 "+coinLabel("pc",language); }
export function sampleTavern(t:(key:string)=>string):Tavern{
 const tavern=createTavern(t("tavern.exampleName"),t("tavern.currencyDefault"));
 tavern.subtitle=t("tavern.exampleSubtitle");tavern.owner=t("tavern.exampleOwner");tavern.description=t("tavern.exampleDescription");
 const entries:[TavernCategory,string,number][]=[["meal","stew",500],["meal","board",300],["drink","ale",200],["drink","juice",100],["room","dorm",500],["room","room",1500],["service","bath",300],["service","stable",200]];
 tavern.items=entries.map(([category,key,price])=>({...createTavernItem(t("tavern.sample."+key),category),description:t("tavern.sample."+key+"Desc"),price,...(category==="room"?{roomCapacity:key==="dorm"?6:4}:{})}));return tavern;
}

// Sound configuration is private until a GM explicitly broadcasts a selected track.
// Formula prices and labels are snapshots; linked articles must still be available and compatible.
export function formulaAvailable(item:TavernItem,items:readonly TavernItem[]):boolean{
 if(!item.available||item.stock===0)return false;
 if(item.category!=="formula"||!item.formulaRefs)return true;
 const required=new Map<string,number>();
 return formulaCourses.every(course=>{const ref=item.formulaRefs?.[course];if(!ref)return true;const linked=items.find(i=>i.id===ref),quantity=(required.get(ref)??0)+1;required.set(ref,quantity);return !!linked&&linked.available&&(linked.stock===undefined||linked.stock>=quantity)&&linked.category===(course==="beverage"?"drink":"meal")&&(course==="beverage"||!linked.mealCourse||linked.mealCourse===course)&&linked.name===item.formula?.[course];});
}
// Explicit allowlist: newly added private fields must never become public by default.
export function publicTavern(t:Tavern):Tavern{
 const {id,name,subtitle,owner,description,kind,standing,currency,appearance}=t;
 return {id,name,subtitle,owner,description,kind,standing,currency,
  ...(appearance?{appearance:{theme:appearance.theme,imageUrl:appearance.imageUrl,duration:appearance.duration}}:{}),
  items:t.items.map(i=>({
   id:i.id,name:i.name,description:i.description,category:i.category,price:i.price,available:formulaAvailable(i,t.items),
   ...(i.roomCapacity===undefined?{}:{roomCapacity:i.roomCapacity}),
   ...(i.roomCount===undefined?{}:{roomCount:i.roomCount}),
   ...(i.roomBilling===undefined?{}:{roomBilling:i.roomBilling}),
   ...(i.mealsIncluded===undefined?{}:{mealsIncluded:i.mealsIncluded}),
   ...(i.mealCourse===undefined?{}:{mealCourse:i.mealCourse}),
   ...(i.category==="room"||i.result===undefined?{}:{result:normalizeTavernResult(i.result)}),
   ...(i.formula?{formula:{starter:i.formula.starter,main:i.formula.main,dessert:i.formula.dessert,beverage:i.formula.beverage}}:{})
  }))
 };
}

// Legacy inventory is measured in units. Explicit room inventory is either whole rooms or shared beds.
export function roomInventory(item:TavernItem){return item.roomCount===undefined?(item.roomCapacity??1):item.roomBilling==="room"?item.roomCount:item.roomCount*(item.roomCapacity??1);}
export function roomUnits(item:TavernItem,guests:number){return item.roomBilling==="room"?Math.ceil(guests/(item.roomCapacity??1)):guests;}
export function roomQuote(item:TavernItem,guests:number,nights:number){return item.price*roomUnits(item,guests)*nights;}
export function freeRoomGuests(item:TavernItem,units:number){return item.roomBilling==="room"?units*(item.roomCapacity??1):units;}
