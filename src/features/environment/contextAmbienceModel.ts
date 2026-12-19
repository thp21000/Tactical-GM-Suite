import {parseWeather,WEATHER_SCENE_KEY,type WeatherScene} from "./weatherSceneModel.ts";
import {parseSolar,SOLAR_SCENE_KEY,type SolarScene} from "./solarModel.ts";
import {parseAmbient,VISION_AMBIENT_KEY,type RulesAmbient} from "./visionProfileModel.ts";
import {ambienceSolar,equalCanonical,parseAmbience,type Ambience} from "./ambienceModel.ts";
import {validateEventSteps} from "./eventPresets.ts";
import {parseEvent,type EventStep} from "./environmentFxModel.ts";
export const CONTEXT_CONFIG_KEY="fr.quentin.tactical-gm-suite/environment/contextConfig";
export const CONTEXT_ACTIVE_KEY="fr.quentin.tactical-gm-suite/environment/contextActive";
export const CONTEXT_SLOTS=["bossVictory","bossIntro","bossCombat","combat","combatEnd","tavern"] as const;
export type ContextSlot=typeof CONTEXT_SLOTS[number];
export type ContextConfig={v:1;owner:string;revision:string;slots:Partial<Record<ContextSlot,string>>;events?:Partial<Record<ContextSlot,EventStep[]>>;tavernId?:string};
export type ContextVisual={weather:WeatherScene;solar:SolarScene;ambient:RulesAmbient};
export type ContextActive=ContextVisual&{v:1;owner:string;revision:string;slot:ContextSlot;expiresAt:number};
export const CONTEXT_LEASE=60000,CONTEXT_RENEW=25000,COMBAT_END_MS=4000;
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const text=(x:unknown,max:number):x is string=>typeof x==="string"&&x.trim().length>0&&x.length<=max;
export function parseContextConfig(x:unknown):ContextConfig|null{
 if(!record(x)||x.v!==1||!text(x.owner,128)||!text(x.revision,64)||!record(x.slots)||x.tavernId!==undefined&&!text(x.tavernId,128))return null;
 const slots:ContextConfig["slots"]={};
 for(const [k,v] of Object.entries(x.slots)){
  if(!(CONTEXT_SLOTS as readonly string[]).includes(k)||!text(v,64))return null;
  slots[k as ContextSlot]=v;
 }
 const events:NonNullable<ContextConfig["events"]>={};
 if(x.events!==undefined){
  if(!record(x.events))return null;
  for(const [k,v] of Object.entries(x.events)){
   if(!(CONTEXT_SLOTS as readonly string[]).includes(k))return null;
   const steps=validateEventSteps(v);if(!steps)return null;
   events[k as ContextSlot]=steps;
  }
 }
 if((slots.tavern||events.tavern)&&!x.tavernId)return null;
 return {v:1,owner:x.owner,revision:x.revision,slots,...(Object.keys(events).length?{events}:{}),...(typeof x.tavernId==="string"?{tavernId:x.tavernId}:{})};
}
export function visualOf(p:Ambience):ContextVisual|null{
 const preset=parseAmbience(p);return preset?{weather:preset.weather,solar:preset.solar,ambient:preset.ambient}:null;
}
export function parseContextActive(x:unknown):ContextActive|null{
 if(!record(x)||x.v!==1||!text(x.owner,128)||!text(x.revision,64)||typeof x.slot!=="string"||!(CONTEXT_SLOTS as readonly string[]).includes(x.slot)||typeof x.expiresAt!=="number"||!Number.isSafeInteger(x.expiresAt)||x.expiresAt<0)return null;
 const weather=parseWeather(x.weather),solar=parseSolar(x.solar),ambient=parseAmbient(x.ambient);
 if(!equalCanonical(weather,x.weather)||!equalCanonical(solar,x.solar)||ambient!==x.ambient||weather.auto||solar.mode==="auto"||solar.owner||solar.grade)return null;
 return {v:1,owner:x.owner,revision:x.revision,slot:x.slot as ContextSlot,expiresAt:x.expiresAt,weather,solar,ambient};
}
export function activeContext(meta:Record<string,unknown>,now=Date.now()):ContextActive|null{
 const config=parseContextConfig(meta[CONTEXT_CONFIG_KEY]),active=parseContextActive(meta[CONTEXT_ACTIVE_KEY]);
 return config&&active&&config.owner===active.owner&&config.revision===active.revision&&!!config.slots[active.slot]&&active.expiresAt>now&&active.expiresAt<=now+CONTEXT_LEASE+5000?active:null;
}
export function effectiveEnvironment(meta:Record<string,unknown>,now=Date.now()){
 const context=activeContext(meta,now);
 return {context,weather:context?.weather??parseWeather(meta[WEATHER_SCENE_KEY]),solar:context?ambienceSolar(parseSolar(meta[SOLAR_SCENE_KEY]),context.solar):parseSolar(meta[SOLAR_SCENE_KEY]),ambient:context?.ambient??parseAmbient(meta[VISION_AMBIENT_KEY])};
}
export type ContextSignals={combat:boolean;boss:boolean;introUntil:number;victoryUntil:number;combatEndUntil:number;tavern:boolean};
export function contextFlags(signals:ContextSignals,now:number):Record<ContextSlot,boolean>{
 return {bossVictory:signals.victoryUntil>now,bossIntro:signals.combat&&signals.boss&&signals.introUntil>now,bossCombat:signals.combat&&signals.boss,combat:signals.combat,combatEnd:!signals.combat&&signals.combatEndUntil>now,tavern:signals.tavern};
}
export function chooseContext(config:ContextConfig,signals:ContextSignals,presets:readonly Ambience[],now:number){
 const candidates=contextFlags(signals,now);
 for(const slot of CONTEXT_SLOTS){
  if(!candidates[slot])continue;
  const preset=presets.find(p=>p.id===config.slots[slot]),visual=preset&&visualOf(preset);
  if(!visual)continue;
  const boundary=slot==="bossVictory"?signals.victoryUntil:slot==="bossIntro"?signals.introUntil:slot==="combatEnd"?signals.combatEndUntil:Infinity;
  return {slot,visual,boundary};
 }
 return null;
}
export function contextTimeline(previous:{key:string;combat:boolean;victoryUntil:number;combatEndUntil:number}|null,key:string,combat:boolean,victory:boolean,now:number,victoryMs:number){
 const same=previous?.key===key;
 return {key,combat,victoryUntil:victory?now+victoryMs:same?previous.victoryUntil:0,combatEndUntil:combat?0:same&&previous.combat?now+COMBAT_END_MS:same?previous.combatEndUntil:0};
}

// Contextual events are edge-triggered, never fired during hydration or config takeover.
// If several signals rise together, the existing context priority selects one;
// all other edges are consumed, even when playback is blocked.
export type ContextEventState={key:string;flags:Record<ContextSlot,boolean>};
export function planContextEvent(previous:ContextEventState|null,config:ContextConfig,signals:ContextSignals,now:number){
 const state={key:JSON.stringify([config.owner,config.revision]),flags:contextFlags(signals,now)};
 const slot=previous?.key===state.key?CONTEXT_SLOTS.find(k=>state.flags[k]&&!previous.flags[k]&&!!config.events?.[k]):undefined;
 return {state,slot};
}
export function contextEventPlayback(steps:EventStep[],id:string,start:number){
 const valid=validateEventSteps(steps);if(!valid)return null;
 return parseEvent({v:1,id,start,origin:"context",...valid[0],...(valid.length>1?{steps:valid.slice(1)}:{})});
}
