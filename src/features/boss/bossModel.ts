import type {InitiativeEncounterState} from "../initiative/initiativeTypes";
import {isCombatActive,sortEncounter} from "../initiative/services/initiativeEncounter.ts";
export const BOSS_KEY="fr.quentin.tactical-gm-suite/boss-profile";
export const BOSS_MODAL_ID="fr.quentin.tactical-gm-suite/boss-presentation";
export const bossStyles=["dark","ornate","arcane","scifi","robot","stone","plant","earth","dragon","demon","ghost","horror"] as const;
export type BossStyle=typeof bossStyles[number];
export const bossStyleAccents:Record<BossStyle,string>={dark:"#aab0c0",ornate:"#b8863b",arcane:"#9975eb",scifi:"#38c7f5",robot:"#e8b44e",stone:"#aeb7bf",plant:"#7bc96a",earth:"#ca9b64",dragon:"#f3ab49",demon:"#ed6156",ghost:"#99e0e9",horror:"#bf86bd"};
export type BossHealthMode="bar"|"text";
export type BossProfile={version:1;name:string;subtitle:string;imageUrl:string;style:BossStyle;accent:string;duration:number;healthBar:boolean;healthMode:BossHealthMode;position:"top"|"bottom"};
export const defaultBossProfile=(name:string):BossProfile=>({version:1,name:name.trim().slice(0,100)||"Boss",subtitle:"",imageUrl:"",style:"ornate",accent:"#b8863b",duration:12,healthBar:true,healthMode:"bar",position:"bottom"});
export function safeBossImage(value:unknown):string{
 if(typeof value!=="string"||value.length>1500||/[\u0000-\u0020\u007f]/.test(value))return "";
 try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password?u.href:"";}catch{return "";}
}
export function normalizeBossProfile(raw:unknown):BossProfile|undefined{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return;
 const v=raw as Record<string,unknown>;
 if(v.version!==1||typeof v.name!=="string"||!v.name.trim()||typeof v.subtitle!=="string"||typeof v.imageUrl!=="string"||(v.imageUrl!==""&&!safeBossImage(v.imageUrl))||!bossStyles.includes(v.style as BossStyle)||typeof v.accent!=="string"||!/^#[0-9a-f]{6}$/i.test(v.accent)||typeof v.duration!=="number"||!Number.isInteger(v.duration)||v.duration<10||v.duration>15||typeof v.healthBar!=="boolean"||(v.healthMode!==undefined&&v.healthMode!=="bar"&&v.healthMode!=="text")||(v.position!=="top"&&v.position!=="bottom"))return;
 return {version:1,name:v.name.trim().slice(0,100),subtitle:v.subtitle.trim().slice(0,160),imageUrl:safeBossImage(v.imageUrl),style:v.style as BossStyle,accent:v.accent,duration:v.duration,healthBar:v.healthBar,healthMode:v.healthMode==="text"?"text":"bar",position:v.position};
}
export function readBossProfile(metadata:Record<string,unknown>){return normalizeBossProfile(metadata[BOSS_KEY]);}
export function activateBossesAtStart(previous:InitiativeEncounterState,next:InitiativeEncounterState,ids:ReadonlySet<string>):InitiativeEncounterState{
 if(isCombatActive(previous)||!isCombatActive(next)||!ids.size)return next;
 let changed=false;
 const participants=next.participants.map(p=>{
  if(!p.sourceItemId||!ids.has(p.sourceItemId)||p.isDefeated||p.isActive&&!p.isHiddenFromPlayers)return p;
  changed=true;return {...p,isActive:true,isHiddenFromPlayers:false,updatedAt:next.updatedAt};
 });
 return changed?sortEncounter({...next,participants}):next;
}
export function bossIntroRemaining(state:InitiativeEncounterState,duration:number,now=Date.now()):number{
 if(!isCombatActive(state))return 0;
 const start=Date.parse(state.createdAt);if(!Number.isFinite(start)||start>now+5000)return 0;
 return Math.max(0,Math.min(duration*1000,start+duration*1000-now));
}
export type BossCandidate={id:string;visible:boolean;profile:BossProfile;image:string;ratio?:number};
export function visibleEncounterBosses(state:InitiativeEncounterState,items:readonly BossCandidate[]):BossCandidate[]{
 if(!isCombatActive(state))return [];
 const eligible=new Set(state.participants.filter(p=>p.isActive&&!p.isDefeated&&!p.isHiddenFromPlayers&&p.sourceItemId).map(p=>p.sourceItemId));
 return items.filter(i=>i.visible&&eligible.has(i.id)).sort((a,b)=>a.id.localeCompare(b.id));
}
