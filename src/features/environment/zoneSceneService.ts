import {commitEnvironmentScene} from "./environmentSceneWrite";
import OBR from "@owlbear-rodeo/sdk";
import {jsonBytes,ROOM_LIMIT_BYTES} from "../../core/storage/roomBudget";
import {ZONE_SCENE_KEY,ZONE_BYTES,parseZones,type ZoneScene} from "./zoneModel";
export async function writeZones(current:()=>boolean,change:(old:ZoneScene)=>ZoneScene|null,check?:(meta:Record<string,unknown>)=>boolean):Promise<ZoneScene|null>{
 if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current())return null;
 const meta=await OBR.scene.getMetadata();if(!current())return null;
 if(check&&!check(meta))return null;
 const raw=meta[ZONE_SCENE_KEY],next=change(parseZones(raw));if(!next)return null;
 const value=parseZones(next);
 if(value.zones.length!==next.zones.length||jsonBytes(value)>ZONE_BYTES)throw Error("zoneQuota");
 if(JSON.stringify(raw)===JSON.stringify(value))return value;
 if(await OBR.player.getRole()!=="GM"||!current())return null;
 const fresh=await OBR.scene.getMetadata();
 if(!current()||JSON.stringify(fresh[ZONE_SCENE_KEY])!==JSON.stringify(raw))return null;
 if(jsonBytes({...fresh,[ZONE_SCENE_KEY]:value})>=ROOM_LIMIT_BYTES)throw Error("sceneQuota");
 return await commitEnvironmentScene({[ZONE_SCENE_KEY]:raw},{[ZONE_SCENE_KEY]:value},current,check)?value:null;
}
