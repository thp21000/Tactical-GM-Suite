import OBR,{type Metadata,type Player} from "@owlbear-rodeo/sdk";
import {createSharedSubscription} from "./sdkLifecycle";
export const subscribeRoomMetadata=createSharedSubscription<Metadata>(emit=>OBR.room.onMetadataChange(emit));
export const subscribePlayerChange=createSharedSubscription<Player>(emit=>OBR.player.onChange(emit));
