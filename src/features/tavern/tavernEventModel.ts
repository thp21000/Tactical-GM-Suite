import type {Tavern} from "./tavernModel.ts";
import type {Crowd,TavernLifeEntry} from "./tavernLifeModel.ts";
export const eventCategories=["social","quest","conflict","trade","festive","mystery"] as const;
export const eventRarities=["common","uncommon","rare"] as const;
export const eventStatuses=["planned","active","resolved"] as const;
export type EventCategory=typeof eventCategories[number];
export type EventRarity=typeof eventRarities[number];
export type EventStatus=typeof eventStatuses[number];
export type EventContext={kind:Tavern["kind"];standing:Tavern["standing"];crowd:Crowd;hour?:number};
export type EventFilters={category?:EventCategory;rarity?:EventRarity};
export type EventCondition={crowd?:Crowd;hours?:[number,number];personId?:string};
export type TavernEvent={condition?:EventCondition;id:string;title:string;text:string;secret:string;category:EventCategory;rarity:EventRarity;status:EventStatus;shared:boolean;templateId:string;dateLabel:string};
export type PublicEvent=Pick<TavernEvent,"id"|"title"|"text">;
export const MAX_EVENTS=50,MAX_ROOM_EVENTS=150,MAX_PUBLIC_EVENTS=3;
export const EVENT_TEMPLATE_IDS=["toast","stranger","quarrel","song","delivery","theft","noble","brewer","courier","knock","fog","challenge","breakfast","debt","caravan","letter","lost-phone","inspection","informant","airlock","alien-guest","distress","water","generator","survivor","ward","guild"] as const;
export const EVENT_TEMPLATE_COUNT=EVENT_TEMPLATE_IDS.length;
const templateIds=new Set<string>(EVENT_TEMPLATE_IDS);
export function createEvent(title:string,id=crypto.randomUUID()):TavernEvent{
 return {id,title,text:"",secret:"",category:"social",rarity:"common",status:"planned",shared:false,templateId:"",dateLabel:""};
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
  const templateId=str(e.templateId,80);if(templateId&&!templateIds.has(templateId))throw Error("invalid");
  return {id:safeId(e.id),...(e.condition===undefined?{}:{condition:normalizeEventCondition(e.condition)}),title:str(e.title,120,true),text:str(e.text,600,true),secret:str(e.secret,1000),category:choice(e.category,eventCategories),rarity:choice(e.rarity,eventRarities),status:choice(e.status,eventStatuses),shared:e.shared,templateId,dateLabel:str(e.dateLabel,300)};
 });
 unique(events);if(events.filter(e=>e.shared&&e.status==="active").length>MAX_PUBLIC_EVENTS)throw Error("invalid");return events;
}
export function normalizePublicEvents(raw:unknown):PublicEvent[]{
 const events=rows(raw,MAX_PUBLIC_EVENTS).map(v=>{const e=rec(v);return {id:safeId(e.id),title:str(e.title,120,true),text:str(e.text,600,true)};});unique(events);return events;
}
export function publicEventsForRows(events:readonly TavernEvent[]):PublicEvent[]{
 return normalizePublicEvents(events.filter(e=>e.shared&&e.status==="active").map(({id,title,text})=>({id,title,text})));
}

export function normalizeEventCondition(raw:unknown):EventCondition{
 const c=rec(raw),out:EventCondition={};
 if(c.crowd!==undefined)out.crowd=choice(c.crowd,["empty","quiet","lively","full"] as const);
 if(c.hours!==undefined){const h=rows(c.hours,2);if(h.length!==2||h.some(n=>typeof n!=="number"||!Number.isInteger(n)||n<0||n>23)||h[0]===h[1])throw Error("invalid");out.hours=h as [number,number];}
 if(c.personId!==undefined)out.personId=safeId(c.personId);
 return out;
}
export function eventReady(event:TavernEvent,entry:TavernLifeEntry,hour?:number):boolean{
 const c=event.condition;if(!c)return true;
 if(c.crowd!==undefined&&c.crowd!==entry.crowd||c.personId!==undefined&&!entry.people.some(p=>p.id===c.personId&&p.present))return false;
 if(c.hours){if(hour===undefined||!Number.isInteger(hour)||hour<0||hour>23)return false;const [start,end]=c.hours;if(!(start<end?hour>=start&&hour<end:hour>=start||hour<end))return false;}
 return true;
}
