import {tavernEra} from "../tavernModel.ts";
import {createEvent,type EventRarity,type EventContext,type EventFilters,type TavernEvent} from "../tavernEventModel.ts";
import {contextualEvents,originalEventText,eventTemplates,type EventTemplate} from "./events.ts";
import type {Language} from "./types.ts";
const rarityWeight:Record<EventRarity,number>={common:10,uncommon:4,rare:1};
const timeMatches=(h:number|undefined,window:EventTemplate["hours"])=>h===undefined||!window||(window[0]<window[1]?h>=window[0]&&h<window[1]:h>=window[0]||h<window[1]);
export function eventCandidates(context:EventContext,filters:EventFilters):EventTemplate[]{
 return eventTemplates.filter(t=>(!t.era||t.era===tavernEra(context.kind))&&(!filters.category||t.category===filters.category)&&(!filters.rarity||t.rarity===filters.rarity)&&(!t.kinds||t.kinds.includes(context.kind))&&(!t.standings||t.standings.includes(context.standing))&&(!t.crowds||t.crowds.includes(context.crowd))&&timeMatches(context.hour,t.hours));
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
