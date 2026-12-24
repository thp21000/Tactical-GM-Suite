import {lightWireRecord} from "./lightSceneCodec.ts";
import {MAX_LIGHTS,LIGHT_BYTES} from "./lightLimits.ts";
import type {LightScene,LightSource} from "./lightModel.ts";
import {jsonBytes} from "../../core/storage/roomBudget.ts";
// 128 random bits encoded as URL-safe base64, 22 characters. No migration
// of existing IDs; references in groups, tools and metadata stay intact.
export function encodeLightId(bytes:Uint8Array){
 if(bytes.length!==16)throw Error("invalid light id bytes");
 return btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
export function newLightId(){return encodeLightId(crypto.getRandomValues(new Uint8Array(16)));}
// Only for newly created lights. Drop exact, established implicit defaults;
// do not compact saved source identities or nondefault settings.
export function compactNewLight(source:LightSource):LightSource{
 const result={...source};
 if(result.day===false)delete result.day;
 if(result.animationSpeed===1)delete result.animationSpeed;
 if(result.animationStrength===100)delete result.animationStrength;
 if(result.shadowSoftness===45)delete result.shadowSoftness;
 if(result.diffusion===50)delete result.diffusion;
 return result;
}
export function lightStorageUsage(scene:LightScene,raw:unknown=scene){
 const bytes=jsonBytes(raw),count=scene.lights.length;
 return {bytes,count,remainingBytes:Math.max(0,LIGHT_BYTES-bytes),remainingSources:Math.max(0,MAX_LIGHTS-count),maxBytes:LIGHT_BYTES,maxSources:MAX_LIGHTS,full:bytes>=LIGHT_BYTES||count>=MAX_LIGHTS};
}

export function projectedLightStorage(scene:LightScene,compact:boolean){return lightStorageUsage(scene,lightWireRecord(scene,compact));}
