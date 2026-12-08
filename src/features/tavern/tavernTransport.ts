import {normalizePublicEvents,type PublicEvent} from "./tavernEventModel.ts";
import {normalizePublicRumors,type PublicRumor} from "./tavernLifeModel.ts";
import {normalizeTavernLibrary,publicTavern,type Tavern} from "./tavernModel.ts";
export const TAVERN_CHANNEL="fr.quentin.tactical-gm-suite/tavern/live-v1";
export const MAX_TAVERN_BYTES=15000,SESSION_MS=2*60*60*1000,MAX_ORDERS=100;
export type OrderLine={id:string;quantity:number};
export type OrderStatus="received"|"accepted"|"rejected";
type Base={v:1;room:string};
export type PublicMenu=Base&{type:"menu";host:string;session:string;expiresAt:number;tavern:Tavern;rumors?:PublicRumor[];events?:PublicEvent[]};
export type OrderRequest=Base&{type:"order";host:string;session:string;id:string;at:number;lines:OrderLine[]};
export type OrderResult=Base&{type:"result";host:string;session:string;id:string;target:string;status:OrderStatus};
export type TavernMessage=PublicMenu|OrderRequest|OrderResult|(Base&{type:"request"})|(Base&{type:"close";host:string;session:string});
export type TavernOrder={id:string;session:string;host:string;sender:string;playerName:string;tavernName:string;currency:string;at:number;status:OrderStatus;lines:{id:string;name:string;quantity:number;price:number}[];total:number};
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const text=(x:unknown,n=128):x is string=>typeof x==="string"&&x.length>0&&x.length<=n;
const ids=(x:unknown):x is string=>text(x)&&/^[A-Za-z0-9_-]+$/.test(x);
const finite=(x:unknown):x is number=>typeof x==="number"&&Number.isFinite(x);
const status=(x:unknown):x is OrderStatus=>x==="received"||x==="accepted"||x==="rejected";
export function parseTavernMessage(raw:unknown,room:string,now=Date.now()):TavernMessage|undefined{
 try{
  if(!record(raw)||raw.v!==1||raw.room!==room||new TextEncoder().encode(JSON.stringify(raw)).byteLength>MAX_TAVERN_BYTES)return;
  const base={v:1 as const,room};
  if(raw.type==="request")return {...base,type:"request"};
  if(!text(raw.host)||!ids(raw.session))return;
  const host=raw.host,session=raw.session;
  if(raw.type==="close")return {...base,type:"close",host,session};
  if(raw.type==="menu"){
   if(!finite(raw.expiresAt)||raw.expiresAt<=now||raw.expiresAt>now+SESSION_MS+10000)return;
   const tavern=publicTavern(normalizeTavernLibrary({version:1,establishments:[raw.tavern]}).establishments[0]);
   const rumors=raw.rumors===undefined?undefined:normalizePublicRumors(raw.rumors);
   const events=raw.events===undefined?[]:normalizePublicEvents(raw.events);
   return {...base,type:"menu",host,session,expiresAt:raw.expiresAt,tavern,...(rumors?.length?{rumors}:{}),...(events.length?{events}:{})};
  }
  if(!ids(raw.id))return;
  const id=raw.id;
  if(raw.type==="result"&&text(raw.target)&&status(raw.status))return {...base,type:"result",host,session,id,target:raw.target,status:raw.status};
  if(raw.type!=="order"||!finite(raw.at)||Math.abs(now-raw.at)>SESSION_MS||!Array.isArray(raw.lines)||!raw.lines.length||raw.lines.length>20)return;
  const seen=new Set<string>(),lines:OrderLine[]=[];
  for(const l of raw.lines){if(!record(l)||!ids(l.id)||seen.has(l.id)||typeof l.quantity!=="number"||!Number.isInteger(l.quantity)||l.quantity<1||l.quantity>99)return;seen.add(l.id);lines.push({id:l.id,quantity:l.quantity});}
  return {...base,type:"order",host,session,id,at:raw.at,lines};
 }catch{return;}
}
export function makeMenu(room:string,host:string,session:string,tavern:Tavern,now=Date.now(),publicRumors?:PublicRumor[],publicEvents?:PublicEvent[]):PublicMenu{
 const clean=publicTavern(normalizeTavernLibrary({version:1,establishments:[tavern]}).establishments[0]);
 const rumors=publicRumors===undefined?[]:normalizePublicRumors(publicRumors);
 const events=publicEvents===undefined?[]:normalizePublicEvents(publicEvents);
 const menu:PublicMenu={v:1,type:"menu",room,host,session,expiresAt:now+SESSION_MS,tavern:clean,...(rumors.length?{rumors}:{}),...(events.length?{events}:{})};
 if(!parseTavernMessage(menu,room,now))throw Error("menuSize");return menu;
}
export function priceOrder(menu:PublicMenu,request:OrderRequest,sender:string,playerName:string,now=Date.now()):TavernOrder|undefined{
 if(menu.room!==request.room||menu.session!==request.session||menu.host!==request.host||menu.expiresAt<=now||!parseTavernMessage(request,menu.room,now))return;
 const lines:TavernOrder["lines"]=[];
 for(const line of request.lines){const item=menu.tavern.items.find(i=>i.id===line.id&&i.available);if(!item)return;lines.push({id:item.id,name:item.name,quantity:line.quantity,price:item.price});}
 return {id:request.id,session:menu.session,host:menu.host,sender,playerName:playerName.slice(0,100),tavernName:menu.tavern.name,currency:menu.tavern.currency,at:now,status:"received",lines,total:lines.reduce((n,l)=>n+l.price*l.quantity,0)};
}
export const orderKey=(order:Pick<TavernOrder,"sender"|"session"|"id">)=>JSON.stringify([order.sender,order.session,order.id]);
export function insertOrder(rows:TavernOrder[],order:TavernOrder):TavernOrder[]{
 if(rows.some(r=>orderKey(r)===orderKey(order)))return rows;
 if(rows.length>=MAX_ORDERS){const i=rows.findIndex(r=>r.status!=="received");if(i<0)throw Error("orderLimit");rows=rows.filter((_,n)=>n!==i);}
 return [...rows,order];
}
