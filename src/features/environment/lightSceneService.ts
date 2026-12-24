import {jsonBytes} from "../../core/storage/roomBudget";
import {shapeEmitter} from "./lightCarrierGeometry";
import {ZONE_SCENE_KEY,parseZones,type ZoneScene} from "./zoneModel";
import {commitEnvironmentScene} from "./environmentSceneWrite";
import OBR,{isWall,type Item} from "@owlbear-rodeo/sdk";
import {isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {nativeWallSegments} from "./fogCompatibilityService";
import {LIGHT_SCENE_KEY,LIGHT_BYTES,MAX_LIGHTS,parseLights,parseLightRecord,normalizeLightScene,resolveLights,type LightScene} from "./lightModel";
import {isCompactLightRecord,lightWireRecord,sameLightWire} from "./lightSceneCodec";
export async function writeLights(current:()=>boolean,change:(old:LightScene)=>LightScene|null,format?:"compact"|"standard"):Promise<LightScene|null>{
 if(!current()||!await OBR.scene.isReady()||!current()||await OBR.player.getRole()!=="GM"||!current())return null;
 const meta=await OBR.scene.getMetadata();if(!current())return null;
 const raw=meta[LIGHT_SCENE_KEY],old=raw==null?parseLights(raw):parseLightRecord(raw);
 if(!old)throw Error("invalidEnvironmentRecord");
 const next=change(old);if(!next)return null;
 if(next.lights.length>MAX_LIGHTS)throw Error("lightCountLimit");
 const value=normalizeLightScene(next);
 if(!value||value.lights.length!==next.lights.length||(value.groups?.length??0)!==(next.groups?.length??0))throw Error("lightQuota");
 const wire=lightWireRecord(value,format?format==="compact":isCompactLightRecord(raw));
 if(jsonBytes(wire)>LIGHT_BYTES||!sameLightWire(parseLightRecord(wire),value))throw Error("lightQuota");
 if(JSON.stringify(raw)===JSON.stringify(wire))return value;
 if(await OBR.player.getRole()!=="GM"||!current())return null;
 const fresh=await OBR.scene.getMetadata();
 if(!current()||JSON.stringify(fresh[LIGHT_SCENE_KEY])!==JSON.stringify(raw))return null;
 return await commitEnvironmentScene({[LIGHT_SCENE_KEY]:raw},{[LIGHT_SCENE_KEY]:wire},current,meta=>value.lights.every(l=>!l.zoneId||parseZones(meta[ZONE_SCENE_KEY]).zones.some(z=>z.id===l.zoneId)||parseLights(raw).lights.some(old=>old.id===l.id&&old.zoneId===l.zoneId)))?value:null;
}
export function isSupportedLightShape(item:Item){return item.type==="SHAPE"&&(item.layer==="DRAWING"||item.layer==="PROP")&&shapeEmitter(item)!==null;}
export function selectedLightCarrier(items:Item[],selection:string[]|undefined){return selection?.length===1?items.find(i=>i.id===selection[0]&&i.visible===true&&(isSupportedTacticalTokenItem(i)||isSupportedLightShape(i))):undefined;}
export function selectedVisibleToken(items:Item[],selection:string[]|undefined){
 return selection?.length===1?items.find(i=>i.id===selection[0]&&i.visible===true&&isSupportedTacticalTokenItem(i)):undefined;
}
export function resolveSceneLights(state:LightScene,items:Item[],dpi:number,rawScale:string,local:Item[]|null=null,zones?:ZoneScene){
 const ids=new Set(state.lights.flatMap(l=>l.anchor.kind!=="fixed"?[l.anchor.itemId]:[]));
 const carriers=items.filter(i=>ids.has(i.id)&&(isSupportedTacticalTokenItem(i)||isSupportedLightShape(i))).map(i=>({id:i.id,position:i.position,rotation:i.rotation,visible:i.visible===true,...(isSupportedLightShape(i)?{emitter:shapeEmitter(i)!}:{})}));
 const walls=state.lights.some(l=>l.enabled&&l.walls)?nativeWallSegments(items,local):[];
 return resolveLights(state,carriers,{dpi,rawScale},walls,zones);
}
export function lightingItemSignature(items:Item[],state:LightScene){
 const enabled=state.lights.filter(l=>l.enabled&&l.intensity>0),walls=enabled.some(l=>l.walls);
 const ids=new Set(enabled.flatMap(l=>l.anchor.kind!=="fixed"?[l.anchor.itemId]:[]));
 if(!walls&&!ids.size)return "[]";
 return JSON.stringify(items.flatMap<unknown[]>(i=>isWall(i)?walls?[[i.id,i.visible,i.position,i.scale,i.rotation,i.doubleSided,i.points,i.zIndex]]:[]:ids.has(i.id)?[[i.id,i.visible,i.position,i.rotation,i.type,i.layer,i.type==="SHAPE"?shapeEmitter(i):null]]:[]));
}
