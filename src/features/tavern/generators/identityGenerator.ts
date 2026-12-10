import {tavernEra,type Tavern} from "../tavernModel.ts";
import {themeData,kindData,standingData,lightingData,sensoryData,themeMottos,slogan,furnitureData,smellData} from "./establishments.ts";
import {pick,localized,type Language} from "./types.ts";
import {themeFor,translateList} from "./context.ts";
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
