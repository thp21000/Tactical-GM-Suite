import OBR,{type Metadata,type Player,type Item} from "@owlbear-rodeo/sdk";
import {createSharedSubscription} from "./sdkLifecycle";
export const subscribeRoomMetadata=createSharedSubscription<Metadata>(emit=>OBR.room.onMetadataChange(emit));
export const subscribePlayerChange=createSharedSubscription<Player>(emit=>OBR.player.onChange(emit));
export const subscribeSceneReady=createSharedSubscription<boolean>(emit=>OBR.scene.onReadyChange(emit));
export const subscribeSceneItems=createSharedSubscription<Item[]>(emit=>OBR.scene.items.onChange(emit));
export const subscribeSceneMetadata=createSharedSubscription<Metadata>(emit=>OBR.scene.onMetadataChange(emit));

// Grid/fog consumers only invalidate their own snapshots; no event payload is cached.
export const subscribeSceneGrid=createSharedSubscription<void>(emit=>OBR.scene.grid.onChange(()=>emit(undefined)));
export const subscribeSceneFog=createSharedSubscription<void>(emit=>OBR.scene.fog.onChange(()=>emit(undefined)));
export const subscribeSceneLocalItems=createSharedSubscription<Item[]>(emit=>OBR.scene.local.onChange(emit));
