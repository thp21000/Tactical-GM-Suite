import {readableEnvironmentRecord} from "./environmentSceneIntegrity";
import {commitEnvironmentScene} from "./environmentSceneWrite";
import OBR from "@owlbear-rodeo/sdk";
import {WEATHER_SCENE_KEY,parseWeather} from "./weatherSceneModel";
import {SOLAR_SCENE_KEY,parseSolar} from "./solarModel";
import {ZONE_SCENE_KEY,parseZones} from "./zoneModel";
import {VISION_AMBIENT_KEY,parseAmbient} from "./visionProfileModel";
import {ambienceLibraryKey,emptyAmbiences,parseAmbienceLibrary,applyAmbience,equalCanonical,type Ambience,type AmbienceLibrary,type AmbienceParts} from "./ambienceModel";
export function readAmbiences(room:string):AmbienceLibrary{
 const raw=localStorage.getItem(ambienceLibraryKey(room));return raw===null?emptyAmbiences():parseAmbienceLibrary(JSON.parse(raw));
}
export function writeAmbiences(room:string,expected:AmbienceLibrary,next:AmbienceLibrary){
 const key=ambienceLibraryKey(room),checked=parseAmbienceLibrary(next);
 if(!equalCanonical(readAmbiences(room),expected))throw Error("conflict");
 localStorage.setItem(key,JSON.stringify(checked));
 return checked;
}
export async function readAmbienceScene(current:()=>boolean){
 if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current())return null;
 const meta=await OBR.scene.getMetadata();if(!current())return null;
 return {weather:parseWeather(meta[WEATHER_SCENE_KEY]),solar:parseSolar(meta[SOLAR_SCENE_KEY]),ambient:parseAmbient(meta[VISION_AMBIENT_KEY]),zones:parseZones(meta[ZONE_SCENE_KEY])};
}
export async function applySceneAmbience(preset:Ambience,follow:boolean,target:string|undefined,current:()=>boolean,parts?:AmbienceParts){
 if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current())return false;
 const owner=await OBR.player.getId();if(!current())return false;
 const meta=await OBR.scene.getMetadata();if(!current())return false;
 const value=applyAmbience(preset,owner,follow,parseZones(meta[ZONE_SCENE_KEY]),target,parts,parseSolar(meta[SOLAR_SCENE_KEY]));if(!value)return false;
 if(value.selected.solar&&preset.solar.colorGrade&&!readableEnvironmentRecord(SOLAR_SCENE_KEY,meta[SOLAR_SCENE_KEY]))return false;
 const changes={...(value.selected.weather?{[WEATHER_SCENE_KEY]:value.weather}:{}),...(value.selected.solar&&preset.solar.colorGrade?{[SOLAR_SCENE_KEY]:value.solar}:{}),...(value.selected.ambient?{[VISION_AMBIENT_KEY]:value.ambient}:{}),...(value.zones?{[ZONE_SCENE_KEY]:value.zones}:{})};
 if(await OBR.player.getRole()!=="GM"||!current())return false;
 const fresh=await OBR.scene.getMetadata();
 if(!current()||Object.keys(changes).some(key=>!equalCanonical(meta[key],fresh[key])))return false;
 return commitEnvironmentScene(Object.fromEntries(Object.keys(changes).map(key=>[key,meta[key]])),changes,current);
}
