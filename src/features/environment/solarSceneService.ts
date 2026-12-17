import {commitEnvironmentScene} from "./environmentSceneWrite";
import OBR from "@owlbear-rodeo/sdk";
import {jsonBytes,ROOM_LIMIT_BYTES} from "../../core/storage/roomBudget";
import {SOLAR_SCENE_KEY,parseSolar,type SolarScene} from "./solarModel";
export async function writeSolar(current:()=>boolean,change:(old:SolarScene)=>SolarScene|null):Promise<SolarScene|null>{
 if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current())return null;
 const meta=await OBR.scene.getMetadata();if(!current())return null;
 const raw=meta[SOLAR_SCENE_KEY],next=change(parseSolar(raw));if(!next)return null;
 const value=parseSolar(next);
 if(value.mode!==next.mode||value.profiles.length!==next.profiles.length||JSON.stringify(value.cycles??null)!==JSON.stringify(next.cycles??null)||JSON.stringify(value.moonProfiles??null)!==JSON.stringify(next.moonProfiles??null))throw Error("invalidSolar");
 if(JSON.stringify(raw)===JSON.stringify(value))return value;
 if(await OBR.player.getRole()!=="GM"||!current())return null;
 const fresh=await OBR.scene.getMetadata();
 if(!current()||JSON.stringify(fresh[SOLAR_SCENE_KEY])!==JSON.stringify(raw))return null;
 if(jsonBytes({...fresh,[SOLAR_SCENE_KEY]:value})>=ROOM_LIMIT_BYTES)throw Error("sceneQuota");
 return await commitEnvironmentScene({[SOLAR_SCENE_KEY]:raw},{[SOLAR_SCENE_KEY]:value},current)?value:null;
}
