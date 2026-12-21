import {serialExecutor} from "./environmentSafetyModel.ts";
export const NATIVE_PLAYER_OWNER="fr.quentin.tactical-gm-suite/environment/localNativePlayer";
export const NATIVE_PLAYER_STATUS="fr.quentin.tactical-gm-suite/environment/nativePlayerStatus";
export function nativePlayerOwned(i:{type:string;metadata:Record<string,unknown>}){
 return i.type==="LIGHT"&&typeof i.metadata[NATIVE_PLAYER_OWNER]==="string";
}
// Same background instance serializes wall changes and player light reconciliation.
export const withNativeGeometry=serialExecutor();
