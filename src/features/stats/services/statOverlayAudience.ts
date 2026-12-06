import type {StatTrackedToken,StatTrackerVisibility} from "../statTypes";
// A hidden Stats profile can still have local GM graphics, but must never
// produce shared graphics, regardless of individual tracker visibility.
export function effectiveOverlayAudience(token:Pick<StatTrackedToken,"isHiddenFromPlayers">,visibility:StatTrackerVisibility):StatTrackerVisibility{
 return token.isHiddenFromPlayers?"gm":visibility;
}
// Group one read of the shared items and one read of local items into the
// three logical audiences. Physical collection wins over metadata for
// cleanup: even malformed private graphics in the shared collection must
// be removed from there, not from the local collection.
export function partitionOverlayItems<T>(shared:readonly T[],local:readonly T[],visibility:(item:T)=>StatTrackerVisibility|undefined):Record<StatTrackerVisibility,T[]>{
 return {public:[...shared],private:local.filter(x=>visibility(x)==="private"),gm:local.filter(x=>visibility(x)!=="private")};
}

export function conditionVisualSignature(token:Pick<StatTrackedToken,"id"|"isHiddenFromPlayers"|"conditions">):string{
 return JSON.stringify([token.id,token.isHiddenFromPlayers===true,token.conditions.map(c=>[c.id,c.conditionId,c.label,c.value,c.createdAt,c.visibility])]);
}
