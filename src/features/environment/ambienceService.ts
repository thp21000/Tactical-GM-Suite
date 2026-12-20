import {ACTIVE_AMBIENCE_KEY,planAmbienceActivation,planAmbienceRemoval} from "./ambienceActiveModel";
import {commitEnvironmentScene} from "./environmentSceneWrite";
import OBR from "@owlbear-rodeo/sdk";
import {WEATHER_SCENE_KEY,parseWeather} from "./weatherSceneModel";
import {SOLAR_SCENE_KEY,parseSolar} from "./solarModel";
import {ZONE_SCENE_KEY,parseZones} from "./zoneModel";
import {VISION_AMBIENT_KEY,parseAmbient} from "./visionProfileModel";
import {ambienceLibraryKey,emptyAmbiences,parseAmbienceLibrary,equalCanonical,type Ambience,type AmbienceLibrary,type AmbienceParts} from "./ambienceModel";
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
async function writeAmbiencePlan(meta:Record<string,unknown>,plan:ReturnType<typeof planAmbienceActivation>,current:()=>boolean){
 if(!plan||!current())return null;
 const expected=Object.fromEntries(Object.keys(plan.changes).map(key=>[key,meta[key]]));
 if(!await commitEnvironmentScene(expected,plan.changes,current))return null;
 return {skipped:plan.skipped};
}
export async function applySceneAmbience(preset:Ambience,follow:boolean,target:string|undefined,current:()=>boolean,parts?:AmbienceParts,expectedToken?:string){
 if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current())return null;
 const owner=await OBR.player.getId();if(!current())return null;
 const meta=await OBR.scene.getMetadata();if(!current())return null;
 const active=meta[ACTIVE_AMBIENCE_KEY] as {token?:string}|undefined;
 if(active?.token!==expectedToken)return null;
 return writeAmbiencePlan(meta,planAmbienceActivation(meta,preset,owner,follow,target,parts,crypto.randomUUID()),current);
}
export async function removeSceneAmbience(token:string,current:()=>boolean){
 if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current())return null;
 const meta=await OBR.scene.getMetadata();if(!current())return null;
 return writeAmbiencePlan(meta,planAmbienceRemoval(meta,token),current);
}
