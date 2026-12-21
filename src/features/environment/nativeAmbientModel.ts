import {effectiveEnvironment} from "./contextAmbienceModel.ts";
import {parseAmbient,uniformRulesAmbient,VISION_AMBIENT_KEY} from "./visionProfileModel.ts";
import {parseArchitecture,ARCHITECTURE_KEY} from "./architectureModel.ts";
import type {LightLevel} from "./environmentModel.ts";
// Scene-wide magical darkness is an explicit dark-scene override, not a
// time-of-day effect. Contextual ambience remains unsupported by the engine.
export function nativeSceneAmbient(meta:Record<string,unknown>,now=Date.now()):LightLevel|null{
 const env=effectiveEnvironment(meta,now);
 const mode=parseAmbient(meta[VISION_AMBIENT_KEY]);
 if(env.context||env.ambient!==mode)return null;
 return uniformRulesAmbient(mode,env.solar);
}
export function nativeSceneMagic(meta:Record<string,unknown>,ambient:LightLevel|null){
 // Only explicit dark mode may turn magical darkness on. A previous manual
 // selection must never silently turn a normal Calendar night magical.
 return ambient==="dark"&&parseAmbient(meta[VISION_AMBIENT_KEY])==="dark"&&parseArchitecture(meta[ARCHITECTURE_KEY])?.magicalDarkness===true;
}
