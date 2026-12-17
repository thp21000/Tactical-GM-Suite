import {isPaused} from "./environmentSafetyModel";
import {commitEnvironmentScene} from "./environmentSceneWrite";
import OBR from "@owlbear-rodeo/sdk";
import {jsonBytes,ROOM_LIMIT_BYTES} from "../../core/storage/roomBudget";
import {FX_EVENT_KEY,parseEvent,type EnvironmentEvent} from "./environmentFxModel";
import {ZONE_SCENE_KEY,parseZones} from "./zoneModel";
export async function writeEvent(event:EnvironmentEvent|null,expected:EnvironmentEvent|null,current:()=>boolean){
 if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current())return false;
 const value=event?parseEvent(event):null;if(event&&!value)return false;
 const meta=await OBR.scene.getMetadata();if(!current())return false;
 const raw=meta[FX_EVENT_KEY];
 if(JSON.stringify(parseEvent(raw))!==JSON.stringify(expected)||value&&isPaused(meta))return false;
 if(value?.zoneId&&!parseZones(meta[ZONE_SCENE_KEY]).zones.some(z=>z.id===value.zoneId&&z.enabled))return false;
 const next=value??{v:1};
 if(jsonBytes({...meta,[FX_EVENT_KEY]:next})>=ROOM_LIMIT_BYTES)return false;
 if(await OBR.player.getRole()!=="GM"||!current())return false;
 const fresh=await OBR.scene.getMetadata();
 if(!current()||JSON.stringify(fresh[FX_EVENT_KEY])!==JSON.stringify(raw))return false;
 if(value?.zoneId&&!parseZones(fresh[ZONE_SCENE_KEY]).zones.some(z=>z.id===value.zoneId&&z.enabled))return false;
 if(jsonBytes({...fresh,[FX_EVENT_KEY]:next})>=ROOM_LIMIT_BYTES)return false;
 return commitEnvironmentScene({[FX_EVENT_KEY]:raw},{[FX_EVENT_KEY]:next},current,fresh=>!value||!isPaused(fresh)&&(!value.zoneId||parseZones(fresh[ZONE_SCENE_KEY]).zones.some(z=>z.id===value.zoneId&&z.enabled)));
}
