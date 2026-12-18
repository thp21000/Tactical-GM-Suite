import {SUITE_PREFIX} from "../../core/storage/roomBudget.ts";
export const ENVIRONMENT_PREFIX=SUITE_PREFIX+"environment/";
export const RENDER_TAGS=["localWeather","localSolar","localFx"] as const;
export type RenderTag=typeof RENDER_TAGS[number];
export type LocalRenderItem={type:string;metadata:Record<string,unknown>};
// Only SDK EFFECT items with expected ownership values. Callers must pass
// local scene items, never shared scene items.
export function ownsRenderItem(item:LocalRenderItem,tag:RenderTag){
 if(item.type!=="EFFECT")return false;
 const value=item.metadata[ENVIRONMENT_PREFIX+tag];
 return tag==="localWeather"?typeof value==="string"&&value.length>0:value===true;
}
