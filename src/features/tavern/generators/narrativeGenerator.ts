import {tavernEra,type Tavern} from "../tavernModel.ts";
import {createRumor,type TavernRumor} from "../tavernLifeModel.ts";
import {createQuest,type TavernQuest} from "../tavernNpcModel.ts";
import {rumorData,questData} from "./narrative.ts";
import {pick,localized,type Language} from "./types.ts";
export function contextualRumor(place:Tavern,lang:Language,rng=Math.random,id:string=crypto.randomUUID()):TavernRumor{
 const row=pick(rumorData[tavernEra(place.kind)],rng);
 return {...createRumor(localized(row.title,lang),id),text:localized(row.text,lang),secret:localized(row.secret,lang),condition:localized(row.condition,lang),endLocation:localized(row.endLocation,lang),truth:row.truth};
}
export function contextualQuest(place:Tavern,lang:Language,rng=Math.random,id:string=crypto.randomUUID()):TavernQuest{
 const row=pick(questData[tavernEra(place.kind)],rng);
 return {...createQuest(localized(row.title,lang),id),objective:localized(row.description,lang),success:localized(row.success,lang),secret:localized(row.secret,lang),reward:localized(row.reward,lang)};
}
