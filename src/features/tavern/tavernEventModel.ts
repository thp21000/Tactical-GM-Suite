import {tavernEra,type Tavern,type TavernEra} from "./tavernModel.ts";
import {contextualEvents,originalEventText,eventTemplates,type EventTemplate} from "./generators/events.ts";
import type {Language} from "./generators/types.ts";
import type {Crowd} from "./tavernLifeModel";
export const eventCategories=["social","quest","conflict","trade","festive","mystery"] as const;
export const eventRarities=["common","uncommon","rare"] as const;
export const eventStatuses=["planned","active","resolved"] as const;
export type EventCategory=typeof eventCategories[number];
export type EventRarity=typeof eventRarities[number];
export type EventStatus=typeof eventStatuses[number];
export type EventContext={kind:Tavern["kind"];standing:Tavern["standing"];crowd:Crowd;hour?:number};
export type EventFilters={category?:EventCategory;rarity?:EventRarity};
export type TavernEvent={id:string;title:string;text:string;secret:string;category:EventCategory;rarity:EventRarity;status:EventStatus;shared:boolean;templateId:string;dateLabel:string};
export type PublicEvent=Pick<TavernEvent,"id"|"title"|"text">;
export const MAX_EVENTS=50,MAX_ROOM_EVENTS=150,MAX_PUBLIC_EVENTS=3;
export const EVENT_TEMPLATE_COUNT=eventTemplates.length;
const rarityWeight:Record<EventRarity,number>={common:10,uncommon:4,rare:1};
const timeMatches=(h:number|undefined,window:EventTemplate["hours"])=>h===undefined||!window||(window[0]<window[1]?h>=window[0]&&h<window[1]:h>=window[0]||h<window[1]);
export function eventCandidates(context:EventContext,filters:EventFilters):EventTemplate[]{
 return eventTemplates.filter(t=>(!t.era||t.era===tavernEra(context.kind))&&(!filters.category||t.category===filters.category)&&(!filters.rarity||t.rarity===filters.rarity)&&(!t.kinds||t.kinds.includes(context.kind))&&(!t.standings||t.standings.includes(context.standing))&&(!t.crowds||t.crowds.includes(context.crowd))&&timeMatches(context.hour,t.hours));
}
export function createEvent(title:string,id=crypto.randomUUID()):TavernEvent{
 return {id,title,text:"",secret:"",category:"social",rarity:"common",status:"planned",shared:false,templateId:"",dateLabel:""};
}
export function drawEvent(context:EventContext,filters:EventFilters,recent:readonly TavernEvent[],t:(key:string)=>string,rng=Math.random,uid=crypto.randomUUID(),language?:Language):TavernEvent|undefined{
 const candidates=eventCandidates(context,filters);if(!candidates.length)return;
 const recentIds=new Set(recent.filter(e=>e.templateId).slice(-3).map(e=>e.templateId));
 const weighted=candidates.map(template=>({template,weight:rarityWeight[template.rarity]*(recentIds.has(template.id)?0.2:1)}));
 const sum=weighted.reduce((n,x)=>n+x.weight,0);
 let roll=Math.max(0,Math.min(.999999999,rng()))*sum;
 let selected=weighted[weighted.length-1].template;
 for(const x of weighted){roll-=x.weight;if(roll<0){selected=x.template;break;}}
 const key="tavern.ev."+selected.id;
 const lang=language??"fr",row=contextualEvents.find(e=>e.id===selected.id)??originalEventText[selected.id as keyof typeof originalEventText];
 const title=row?.title[lang]??t(key+".title"),text=row?.text[lang]??t(key+".text"),secret=row?.secret[lang]??t(key+".secret");
 return {...createEvent(title,uid),text,secret,category:selected.category,rarity:selected.rarity,templateId:selected.id};
}
const rec=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=="object"||Array.isArray(v))throw Error("invalid");return v as Record<string,unknown>;};
const str=(v:unknown,max:number,required=false)=>{if(typeof v!=="string"||v.length>max||required&&!v.trim())throw Error("invalid");return v.trim();};
const safeId=(v:unknown)=>{const s=str(v,80,true);if(!/^[a-zA-Z0-9_-]+$/.test(s)||["__proto__","constructor","prototype"].includes(s))throw Error("invalid");return s;};
const choice=<T extends string>(v:unknown,values:readonly T[]):T=>{if(!values.includes(v as T))throw Error("invalid");return v as T;};
const rows=(v:unknown,max:number):unknown[]=>{if(!Array.isArray(v)||v.length>max)throw Error("invalid");return v;};
const unique=(v:{id:string}[])=>{if(new Set(v.map(x=>x.id)).size!==v.length)throw Error("invalid");};
export function normalizeEvents(raw:unknown):TavernEvent[]{
 const events=rows(raw,MAX_EVENTS).map(v=>{
  const e=rec(v);if(typeof e.shared!=="boolean")throw Error("invalid");
  const templateId=str(e.templateId,80);if(templateId&&!eventTemplates.some(t=>t.id===templateId))throw Error("invalid");
  return {id:safeId(e.id),title:str(e.title,120,true),text:str(e.text,600,true),secret:str(e.secret,1000),category:choice(e.category,eventCategories),rarity:choice(e.rarity,eventRarities),status:choice(e.status,eventStatuses),shared:e.shared,templateId,dateLabel:str(e.dateLabel,300)};
 });
 unique(events);if(events.filter(e=>e.shared&&e.status==="active").length>MAX_PUBLIC_EVENTS)throw Error("invalid");return events;
}
export function normalizePublicEvents(raw:unknown):PublicEvent[]{
 const events=rows(raw,MAX_PUBLIC_EVENTS).map(v=>{const e=rec(v);return {id:safeId(e.id),title:str(e.title,120,true),text:str(e.text,600,true)};});unique(events);return events;
}
export function publicEventsForRows(events:readonly TavernEvent[]):PublicEvent[]{
 return normalizePublicEvents(events.filter(e=>e.shared&&e.status==="active").map(({id,title,text})=>({id,title,text})));
}
