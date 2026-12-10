import type {Tavern} from "../tavernModel.ts";
import {pick,type Language} from "./types.ts";
export const themeFor=(place:Tavern)=>place.appearance?.theme??"rustic";
export const translateList=(value:Record<Language,readonly string[]>,lang:Language,rng:()=>number)=>pick(value[lang]??value.fr,rng);
