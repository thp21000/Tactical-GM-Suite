import type {WeatherScene,WeatherKind} from "./weatherSceneModel.ts";
import {weatherFrame} from "./weatherRenderFrame.ts";
import {containsZone,type ZoneScene,type ZonePoint} from "./zoneModel.ts";
import {zoneWeatherProfile} from "./zoneWeatherModel.ts";
import type {VisionResult,VisionSystem} from "./environmentModel.ts";
export const SIGHT_LIMITS=[1,2,3,4,6,8,12] as const;
export type SightLimit=typeof SIGHT_LIMITS[number];
export function validSightLimit(x:unknown):x is SightLimit{return typeof x==="number"&&(SIGHT_LIMITS as readonly number[]).includes(x);}
export function sightDistance(cells:SightLimit|undefined,dpi:number|undefined):number|null{
 return validSightLimit(cells)&&typeof dpi==="number"&&Number.isFinite(dpi)&&dpi>0?cells*dpi:null;
}
export function weatherObscurersAt(weather:WeatherScene,zones:ZoneScene,p:ZonePoint):WeatherKind[]{
 const zone=[...zones.zones].reverse().find(z=>z.enabled&&z.weather!=="inherit"&&containsZone(z,p));
 const frame=weatherFrame(zone?zoneWeatherProfile(zone):weather);
 return frame.filter(l=>["fog","rain","snow","hail","sand","embers"].includes(l.kind)).map(l=>l.kind);
}
// Explicit GM ruling. Visual weather alone never changes game rules.
export function applySceneObscurement(result:VisionResult|null,system:VisionSystem,concealment:boolean):VisionResult|null{
 if(!concealment||result?.visibility!=="clear")return result;
 return system==="PF2E"?{...result,visibility:"concealed"}:system==="DND5E"?{...result,visibility:"obscured"}:result;
}
