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

// The solar grade is an artistic lighting layer, independent of the fog
// geometry. In automatic mode keep the configured observer field continuous
// across time-of-day transitions. The GM can opt into strict solar rules;
// explicit manual light levels, magical darkness and local rule zones still
// constrain vision. Do not invent a light level when the solar data is absent.
export function nativeFogAmbient(meta:Record<string,unknown>,now=Date.now()):LightLevel|null{
 const actual=nativeSceneAmbient(meta,now);
 if(actual===null)return null;
 const state=parseArchitecture(meta[ARCHITECTURE_KEY]);
 return parseAmbient(meta[VISION_AMBIENT_KEY])==="auto"&&state?.solarFogRules!==true?"bright":actual;
}
