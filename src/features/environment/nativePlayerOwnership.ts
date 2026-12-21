import {serialExecutor} from "./environmentSafetyModel.ts";
export const NATIVE_PLAYER_OWNER="fr.quentin.tactical-gm-suite/environment/localNativePlayer";
export const NATIVE_PLAYER_STATUS="fr.quentin.tactical-gm-suite/environment/nativePlayerStatus";
export function nativePlayerOwned(i:{type:string;metadata:Record<string,unknown>}){
 return i.type==="LIGHT"&&typeof i.metadata[NATIVE_PLAYER_OWNER]==="string";
}
// Same background instance serializes wall changes and player light reconciliation.
export const withNativeGeometry=serialExecutor();

export const NATIVE_GREY_OWNER="fr.quentin.tactical-gm-suite/environment/localNativeGrey";
export function nativeGreyOwned(i:{type:string;metadata:Record<string,unknown>}){return i.type==="EFFECT"&&i.metadata[NATIVE_GREY_OWNER]===true;}
export const nativePlayerVisualOwned=(i:{type:string;metadata:Record<string,unknown>})=>nativePlayerOwned(i)||nativeGreyOwned(i);
