import {parseLight,type LightScene,type LightSource} from "./lightModel.ts";
export const LIGHT_PREVIEW_TTL=4000;
export type LightPreview={room:string;session:string;expires:number;base:LightSource;draft:LightSource};
export function parseLightPreview(raw:unknown,room:string,now=Date.now()):LightPreview|null{
 if(!raw||typeof raw!=="object")return null;
 const x=raw as Record<string,unknown>,base=parseLight(x.base),draft=parseLight(x.draft);
 if(x.room!==room||typeof x.session!=="string"||x.session.length>64||typeof x.expires!=="number"||!Number.isFinite(x.expires)||x.expires<=now||x.expires>now+LIGHT_PREVIEW_TTL||!base||!draft||base.id!==draft.id)return null;
 return {room,session:x.session,expires:x.expires,base,draft};
}
export function applyLightPreview(scene:LightScene,preview:LightPreview|null):LightScene{
 if(!preview||!scene.lights.some(l=>l.id===preview.base.id&&JSON.stringify(l)===JSON.stringify(preview.base)))return scene;
 return {...scene,lights:scene.lights.map(l=>l.id===preview.base.id?preview.draft:l)};
}
