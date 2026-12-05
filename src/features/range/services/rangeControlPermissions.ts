import type {Item} from "@owlbear-rodeo/sdk";
import {readTokenPlayerAssignment} from "../../../core/tokens/tokenPlayerAssignment";
import {canControlRangePolicy} from "./rangeControlPolicy";
export function canControlRange(isGm:boolean,playerId:string|undefined,item:Pick<Item,"metadata"|"visible">,participant:{isActive:boolean;isHiddenFromPlayers:boolean}|undefined):boolean{
 return canControlRangePolicy(isGm,playerId,readTokenPlayerAssignment(item)?.playerId,item.visible!==false,participant);
}
