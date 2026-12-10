import {MAX_LOGICAL_BYTES} from "./tavernFrames.ts";
import {normalizePublicEvents,type PublicEvent} from "./tavernEventModel.ts";
import {normalizePublicRumors,type PublicRumor} from "./tavernLifeModel.ts";
import {normalizeTavernLibrary,publicTavern,type Tavern} from "./tavernModel.ts";
export const TAVERN_CHANNEL="fr.quentin.tactical-gm-suite/tavern/live-v1";
export const MAX_TAVERN_BYTES=15000,SESSION_MS=2*60*60*1000,MAX_ORDERS=100;
export type OrderLine={id:string;quantity:number};
export type OrderStatus="received"|"accepted"|"rejected";
type Base={v:1;room:string};
export type PublicMenu=Base&{type:"menu";host:string;session:string;expiresAt:number;revision?:number;tavern:Tavern;rumors?:PublicRumor[];events?:PublicEvent[]};
export type OrderRequest=Base&{type:"order";host:string;session:string;id:string;at:number;lines:OrderLine[]};
export type OrderResult=Base&{type:"result";host:string;session:string;id:string;target:string;status:OrderStatus};
export type TavernMessage=PublicMenu|OrderRequest|OrderResult|(Base&{type:"request"})|(Base&{type:"close";host:string;session:string;expiresAt?:number});
export type TavernOrder={id:string;session:string;host:string;sender:string;playerName:string;tavernName:string;tavernId?:string;currency:string;at:number;status:OrderStatus;lines:{id:string;name:string;quantity:number;price:number}[];total:number};
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const text=(x:unknown,n=128):x is string=>typeof x==="string"&&x.length>0&&x.length<=n;
const ids=(x:unknown):x is string=>text(x)&&/^[A-Za-z0-9_-]+$/.test(x);
const finite=(x:unknown):x is number=>typeof x==="number"&&Number.isFinite(x);
const status=(x:unknown):x is OrderStatus=>x==="received"||x==="accepted"||x==="rejected";
export function parseTavernMessage(raw:unknown,room:string,now=Date.now(),maxBytes=MAX_TAVERN_BYTES):TavernMessage|undefined{
 try{
  if(!record(raw)||raw.v!==1||raw.room!==room||new TextEncoder().encode(JSON.stringify(raw)).byteLength>maxBytes)return;
  const base={v:1 as const,room};
  if(raw.type==="request")return {...base,type:"request"};
  if(!text(raw.host)||!ids(raw.session))return;
  const host=raw.host,session=raw.session;
  if(raw.type==="close"){if(raw.expiresAt!==undefined&&(!finite(raw.expiresAt)||raw.expiresAt<=now||raw.expiresAt>now+SESSION_MS+10000))return;return {...base,type:"close",host,session,...(raw.expiresAt===undefined?{}:{expiresAt:raw.expiresAt})};}
  if(raw.type==="menu"){
   if(!finite(raw.expiresAt)||raw.expiresAt<=now||raw.expiresAt>now+SESSION_MS+10000)return;
   const tavern=publicTavern(normalizeTavernLibrary({version:1,establishments:[raw.tavern]}).establishments[0]);
   const rumors=raw.rumors===undefined?undefined:normalizePublicRumors(raw.rumors);
   const events=raw.events===undefined?[]:normalizePublicEvents(raw.events);
   if(raw.revision!==undefined&&(typeof raw.revision!=="number"||!Number.isSafeInteger(raw.revision)||raw.revision<0||raw.revision>1000000000))return;
   return {...base,type:"menu",host,session,expiresAt:raw.expiresAt,...(raw.revision===undefined?{}:{revision:raw.revision}),tavern,...(rumors?.length?{rumors}:{}),...(events.length?{events}:{})};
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
 if(!parseTavernMessage(menu,room,now,MAX_LOGICAL_BYTES))throw Error("menuSize");return menu;
}
export function priceOrder(menu:PublicMenu,request:OrderRequest,sender:string,playerName:string,now=Date.now()):TavernOrder|undefined{
 if(menu.room!==request.room||menu.session!==request.session||menu.host!==request.host||menu.expiresAt<=now||!parseTavernMessage(request,menu.room,now))return;
 const lines:TavernOrder["lines"]=[];
 for(const line of request.lines){const item=menu.tavern.items.find(i=>i.id===line.id&&i.available);if(!item)return;lines.push({id:item.id,name:item.name,quantity:line.quantity,price:item.price});}
 return {id:request.id,session:menu.session,host:menu.host,sender,playerName:playerName.slice(0,100),tavernName:menu.tavern.name,tavernId:menu.tavern.id,currency:menu.tavern.currency,at:now,status:"received",lines,total:lines.reduce((n,l)=>n+l.price*l.quantity,0)};
}
export const orderKey=(order:Pick<TavernOrder,"sender"|"session"|"id">)=>JSON.stringify([order.sender,order.session,order.id]);
export function insertOrder(rows:TavernOrder[],order:TavernOrder,activeSession=order.session,protectedSessions:readonly string[]=[]):TavernOrder[]{
 if(rows.some(r=>orderKey(r)===orderKey(order)))return rows;
 if(rows.length>=MAX_ORDERS){const i=rows.findIndex(r=>r.status!=="received"&&r.session!==activeSession&&!protectedSessions.includes(r.session));if(i<0)throw Error("orderLimit");rows=rows.filter((_,n)=>n!==i);}
 return [...rows,order];
}

// A session represents immutable commercial terms. Narrative and presentation
// updates can reuse it without invalidating carts or unacknowledged orders.
export function commercialSignature(t:Tavern){t=publicTavern(t);return JSON.stringify([t.id,t.currency,[...t.items].sort((a,b)=>a.id.localeCompare(b.id)).map(i=>[i.id,i.name,i.category,i.price,i.available,i.roomCapacity??null,i.mealsIncluded??null,i.mealCourse??null,i.formula??null])]);}
export function updatePublicMenu(old:PublicMenu|null,next:PublicMenu,now=Date.now()):PublicMenu{
 if(!old||old.host!==next.host||old.expiresAt<=now)return next;
 if(commercialSignature(old.tavern)!==commercialSignature(next.tavern))return {...next,expiresAt:Math.max(next.expiresAt,old.expiresAt+1)};
 const merged={...next,session:old.session,expiresAt:old.expiresAt,revision:(old.revision??0)+1};
 if(!parseTavernMessage(merged,next.room,now,MAX_LOGICAL_BYTES))throw Error("menuSize");return merged;
}
export type ClosedMenu={host:string;session:string;expiresAt:number};
export function acceptPublicMenu(old:PublicMenu|null,next:PublicMenu,closed:readonly ClosedMenu[],now=Date.now()){
 if(closed.some(x=>x.expiresAt>now&&x.host===next.host&&(x.session===next.session||x.expiresAt>next.expiresAt)))return false;
 if(!old)return true;
 if(old.host===next.host&&old.session===next.session)return (next.revision??0)>(old.revision??0);
 return next.expiresAt>old.expiresAt||next.expiresAt===old.expiresAt&&next.session>old.session;
}
export const orderStorageKey=(room:string)=>"fr.quentin.tactical-gm-suite/tavern-live/"+room+"/orders";
export function normalizeOrders(raw:unknown):TavernOrder[]{
 if(!Array.isArray(raw)||raw.length>MAX_ORDERS)throw Error("invalid");
 const seen=new Set<string>(),int=(v:unknown,min:number,max:number):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=min&&v<=max;
 return raw.map(r=>{
  if(!record(r)||!ids(r.id)||!ids(r.session)||!text(r.host)||!text(r.sender)||typeof r.playerName!=="string"||r.playerName.length>100||!text(r.tavernName,100)||(r.tavernId!==undefined&&!ids(r.tavernId))||!text(r.currency,12)||!int(r.at,0,8640000000000000)||!status(r.status)||!Array.isArray(r.lines)||r.lines.length<1||r.lines.length>20)throw Error("invalid");
  const lineIds=new Set<string>(),lines:TavernOrder["lines"]=r.lines.map(l=>{
   if(!record(l)||!ids(l.id)||lineIds.has(l.id)||!text(l.name,100)||!int(l.quantity,1,99)||!int(l.price,0,100000000))throw Error("invalid");
   lineIds.add(l.id);return {id:l.id,name:l.name,quantity:l.quantity,price:l.price};
  });
  const total=lines.reduce((n,l)=>n+l.price*l.quantity,0);if(r.total!==total)throw Error("invalid");
  const order:TavernOrder={id:r.id,session:r.session,host:r.host,sender:r.sender,playerName:r.playerName,tavernName:r.tavernName,...(r.tavernId===undefined?{}:{tavernId:r.tavernId}),currency:r.currency,at:r.at,status:r.status,lines,total};
  const key=orderKey(order);if(seen.has(key))throw Error("invalid");seen.add(key);return order;
 });
}
