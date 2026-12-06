import OBR,{type Metadata,type Player,type Item} from "@owlbear-rodeo/sdk";
import {createSharedSubscription} from "./sdkLifecycle";
export const subscribeRoomMetadata=createSharedSubscription<Metadata>(emit=>OBR.room.onMetadataChange(emit));
export const subscribePlayerChange=createSharedSubscription<Player>(emit=>OBR.player.onChange(emit));
export const subscribeSceneReady=createSharedSubscription<boolean>(emit=>OBR.scene.onReadyChange(emit));
export const subscribeSceneItems=createSharedSubscription<Item[]>(emit=>OBR.scene.items.onChange(emit));
export const subscribeSceneMetadata=createSharedSubscription<Metadata>(emit=>OBR.scene.onMetadataChange(emit));
