import {tavernEra,type Tavern} from "../tavernModel.ts";
import {createRumor,type TavernRumor} from "../tavernLifeModel.ts";
import {createQuest,type TavernQuest} from "../tavernNpcModel.ts";
import {rumorData,questData} from "./narrative.ts";
import {pick,localized,type Language} from "./types.ts";
export function contextualRumor(place:Tavern,lang:Language,rng=Math.random,id:string=crypto.randomUUID()):TavernRumor{
 const row=pick(rumorData[tavernEra(place.kind)],rng);
 return {...createRumor(localized(row.title,lang),id),generatorId:row.id,text:localized(row.text,lang),secret:localized(row.secret,lang),condition:localized(row.condition,lang),endLocation:localized(row.endLocation,lang),truth:row.truth};
}
export function contextualQuest(place:Tavern,lang:Language,rng=Math.random,id:string=crypto.randomUUID()):TavernQuest{
 const row=pick(questData[tavernEra(place.kind)],rng);
 return {...createQuest(localized(row.title,lang),id),generatorId:row.id,objective:localized(row.description,lang),success:localized(row.success,lang),secret:localized(row.secret,lang),reward:localized(row.reward,lang)};
}

export function contextualLinkedQuest(place:Tavern,rumor:TavernRumor,lang:Language,id:string=crypto.randomUUID()):TavernQuest|undefined{
 const row=questData[tavernEra(place.kind)].find(q=>q.rumorId===rumor.generatorId);if(!row)return;
 const original=rumorData[tavernEra(place.kind)].find(r=>r.id===row.rumorId);
 const customText=original&&rumor.text!==original.text.fr&&rumor.text!==original.text.en;
 const customCondition=original&&rumor.condition&&rumor.condition!==original.condition.fr&&rumor.condition!==original.condition.en;
 return {...createQuest(localized(row.title,lang),id),generatorId:row.id,rumorId:rumor.id,objective:customText?(rumor.text+" "+(lang==="fr"?"Vérifier cette piste et faire un rapport.":"Investigate this lead and report back.")).slice(0,1000):localized(row.description,lang),success:customCondition?(rumor.condition+" "+(lang==="fr"?"Confirmer les faits et faire un rapport.":"Confirm the facts and report back.")).slice(0,1000):localized(row.success,lang),reward:localized(row.reward,lang),secret:rumor.secret,...(rumor.reference?{reference:rumor.reference}:{}),...(rumor.pages?{pages:rumor.pages}:{}),...(rumor.endLocation?{endLocation:rumor.endLocation}:{})};
}
