export function canControlRangePolicy(isGm:boolean,playerId:string|undefined,assignedPlayerId:string|undefined,visible:boolean,participant:{isActive:boolean;isHiddenFromPlayers:boolean}|undefined):boolean{
 return !!participant&&(isGm||!!playerId&&playerId===assignedPlayerId&&participant.isActive&&!participant.isHiddenFromPlayers&&visible);
}
