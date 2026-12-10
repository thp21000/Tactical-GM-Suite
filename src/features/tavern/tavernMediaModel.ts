import type {Tavern,TavernEra} from "./tavernModel.ts";
const themesByEra={
 fantasy:["medieval","viking","gladiator","desert","asian","aztec","pirate","dwarven","elven","gothic","steampunk","barbarian"],
 modern:["metropolis","industrial","1920s","1950s","1980s","1990s","2000s","detective","espionage","mafia"],
 scifi:["asteroid","alien","galactic","robotic","cyberspace","organic","cyberpunk"],
 postapo:["wasteland","verdant","glacial","nuclear-winter","zombie","scrap","underground","bunker"],
} as const;
export const tavernThemes=[...themesByEra.fantasy,...themesByEra.modern,...themesByEra.scifi,...themesByEra.postapo,"rustic","noble","shadow","scifi"] as const;
export type TavernTheme=typeof tavernThemes[number];
export function themesForEra(era:TavernEra,preserved?:TavernTheme):readonly TavernTheme[]{
 const themes:readonly TavernTheme[]=themesByEra[era];return preserved&&!themes.includes(preserved)?[...themes,preserved]:themes;
}
export const defaultThemeForEra=(era:TavernEra):TavernTheme=>themesByEra[era][0];
export const ambientCrowds=["empty","quiet","lively","full"] as const;
export type AmbientCrowd=typeof ambientCrowds[number];
export type TavernAppearance={theme:TavernTheme;imageUrl:string;duration:number};
export type TavernAmbience=Record<AmbientCrowd,string>;
export const defaultAppearance=():TavernAppearance=>({theme:"rustic",imageUrl:"",duration:8});
export const defaultAmbience=():TavernAmbience=>({empty:"",quiet:"",lively:"",full:""});
const rec=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=="object"||Array.isArray(v))throw Error("invalid");return v as Record<string,unknown>;};
const str=(v:unknown,n:number,required=false)=>{if(typeof v!=="string"||v.length>n||required&&!v.trim())throw Error("invalid");return v.trim();};
export function mediaUrl(raw:unknown):string{
 const value=str(raw,1500);if(!value)return "";
 if(/[\u0000-\u0020\u007f]/.test(value))throw Error("invalid");
 const url=new URL(value);if(url.protocol!=="https:"||url.username||url.password||url.href.length>1500)throw Error("invalid");return url.href;
}
export function normalizeAppearance(raw:unknown):TavernAppearance{
 const a=rec(raw);if(!tavernThemes.includes(a.theme as TavernTheme)||typeof a.duration!=="number"||!Number.isInteger(a.duration)||a.duration<5||a.duration>15)throw Error("invalid");
 return {theme:a.theme as TavernTheme,imageUrl:mediaUrl(a.imageUrl),duration:a.duration};
}
export function normalizeAmbience(raw:unknown):TavernAmbience{
 const a=rec(raw);return {empty:mediaUrl(a.empty??""),quiet:mediaUrl(a.quiet??""),lively:mediaUrl(a.lively??""),full:mediaUrl(a.full??"")};
}
export const selectAmbience=(a:TavernAmbience|undefined,crowd:AmbientCrowd)=>a?.[crowd]??"";
export const TAVERN_MEDIA_CHANNEL="fr.quentin.tactical-gm-suite/tavern/media-v1";
export const TAVERN_PRESENTATION_ID="fr.quentin.tactical-gm-suite/tavern-presentation";
export const MEDIA_TTL=7200000,COMMAND_TTL=10000;
type Base={v:1;room:string;host:string;id:string;at:number};
type ArrivalPayload={type:"arrival";name:string;subtitle:string;appearance:TavernAppearance;standing?:Tavern["standing"]};
type AmbientPayload={type:"ambient";url:string;startedAt?:number;stateAt?:number;target?:string};
export type MediaPayload=ArrivalPayload|AmbientPayload;
export type ArrivalCommand=Base&ArrivalPayload;
export type MediaCommand=Base&MediaPayload;
export function parseMediaCommand(raw:unknown,room:string,now=Date.now()):MediaCommand|undefined{
 try{
  const c=rec(raw);
  if(c.v!==1||c.room!==room||typeof c.at!=="number"||!Number.isSafeInteger(c.at)||c.at>now+5000||now-c.at>COMMAND_TTL||new TextEncoder().encode(JSON.stringify(c)).byteLength>5000)return;
  const host=str(c.host,128,true),id=str(c.id,80,true);if(!/^[A-Za-z0-9_-]+$/.test(id))return;
  const base={v:1 as const,room,host,id,at:c.at};
  if(c.type==="arrival"){const appearance=normalizeAppearance(c.appearance);if(c.at+appearance.duration*1000<=now)return;if(c.standing!==undefined&&c.standing!=="poor"&&c.standing!=="modest"&&c.standing!=="standard"&&c.standing!=="luxury")return;return {...base,type:"arrival",name:str(c.name,100,true),subtitle:str(c.subtitle,160),appearance,...(c.standing===undefined?{}:{standing:c.standing})};}
  if(c.type==="ambient"){const url=mediaUrl(c.url);const stateAt=c.stateAt??c.at;if(typeof stateAt!=="number"||!Number.isSafeInteger(stateAt)||stateAt<0||stateAt>c.at||now-stateAt>=MEDIA_TTL)return;if(c.startedAt!==undefined&&(typeof c.startedAt!=="number"||!Number.isSafeInteger(c.startedAt)||c.startedAt<0||c.startedAt>stateAt))return;if(c.target!==undefined&&(typeof c.target!=="string"||!c.target.trim()||c.target.length>128))return;return {...base,type:"ambient",url,...(c.startedAt===undefined?{}:{startedAt:c.startedAt as number}),...(c.stateAt===undefined?{}:{stateAt}),...(c.target===undefined?{}:{target:c.target as string})};}
 }catch{return;}
}
export function makeMediaCommand(room:string,host:string,id:string,payload:MediaPayload,at=Date.now()):MediaCommand{
 const value=parseMediaCommand({v:1,room,host,id,at,...payload},room,at);if(!value)throw Error("invalid");return value;
}
export function encodeArrival(command:ArrivalCommand){return "#arrival="+encodeURIComponent(JSON.stringify(command));}
export function decodeArrival(hash:string,now=Date.now()):ArrivalCommand|undefined{
 try{if(!hash.startsWith("#arrival=")||hash.length>20000)return;const raw=JSON.parse(decodeURIComponent(hash.slice(9)));if(typeof raw?.room!=="string")return;const c=parseMediaCommand(raw,raw.room,now);return c?.type==="arrival"?c:undefined;}catch{return;}
}
export const TAVERN_AUDIO_KEY="fr.quentin.tactical-gm-suite/tavern-audio";
export type AudioSettings={volume:number;muted:boolean};
export const defaultAudioSettings=():AudioSettings=>({volume:.35,muted:false});
export function normalizeAudioSettings(raw:unknown):AudioSettings{
 try{const x=rec(raw);return {volume:typeof x.volume==="number"&&Number.isFinite(x.volume)?Math.max(0,Math.min(1,x.volume)):.35,muted:x.muted===true};}catch{return defaultAudioSettings();}
}

export const ambientExpiry=(c:Extract<MediaCommand,{type:"ambient"}>)=>(c.stateAt??c.at)+MEDIA_TTL;
export function isAmbientSyncRequest(raw:unknown,room:string,now=Date.now()):boolean{
 try{const c=rec(raw);return c.v===1&&c.type==="ambient-sync"&&c.room===room&&typeof c.at==="number"&&Number.isSafeInteger(c.at)&&c.at<=now+5000&&now-c.at<=COMMAND_TTL&&new TextEncoder().encode(JSON.stringify(c)).byteLength<=512;}catch{return false;}
}

export type AmbientCommand=Extract<MediaCommand,{type:"ambient"}>;
// A refresh of the same loop extends validity without resetting its playback anchor.
export function reconcileAmbient(previous:AmbientCommand|undefined,next:AmbientCommand):AmbientCommand|undefined{
 const revision=next.stateAt??next.at;if(previous&&revision<(previous.stateAt??previous.at))return;
 if(previous&&next.url&&previous.url===next.url&&previous.host===next.host&&!next.target&&ambientExpiry(previous)>next.at)return {...next,startedAt:previous.startedAt??previous.at};
 return next;
}
