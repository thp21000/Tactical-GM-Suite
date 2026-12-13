import type {StatTrackedToken} from "../statTypes";
// Dormant profiles may keep a name, but never render their saved trackers.
export function nameDockToken(token:StatTrackedToken):StatTrackedToken{
 return token.isTracked===false?{...token,trackers:[]}:token;
}
export function needsNameDock(token:StatTrackedToken):boolean{
 return token.isTracked!==false||token.showNameOnToken===true;
}
