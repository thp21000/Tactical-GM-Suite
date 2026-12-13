import {MAX_LOGICAL_BYTES} from "./tavernFrames.ts";
import {normalizePublicEvents,type PublicEvent} from "./tavernEventModel.ts";
import {normalizePublicRumors,type PublicRumor} from "./tavernLifeModel.ts";
import {normalizeTavernLibrary,normalizeTavernResult,publicTavern,categories,roomUnits,type Tavern,type TavernCategory,type TavernResult} from "./tavernModel.ts";
export const TAVERN_CHANNEL="fr.quentin.tactical-gm-suite/tavern/live-v1";
export const MAX_TAVERN_BYTES=15000,SESSION_MS=2*60*60*1000,MAX_ORDERS=100;
export type OrderLine={id:string;quantity:number;nights?:number};
export const orderStatuses=["received","accepted","preparing","served","paid","rejected","cancelled","refunded"] as const;
export type OrderStatus=typeof orderStatuses[number];
export const terminalOrder=(s:OrderStatus)=>s==="paid"||s==="rejected"||s==="cancelled"||s==="refunded";
type Base={v:1;room:string};
export type PublicMenu=Base&{type:"menu";host:string;session:string;expiresAt:number;revision?:number;tavern:Tavern;rumors?:PublicRumor[];events?:PublicEvent[]};
export type OrderRequest=Base&{type:"order";checkout?:true;host:string;session:string;id:string;at:number;lines:OrderLine[]};
export type OrderReceipt=Pick<TavernOrder,"currency"|"lines"|"total"|"tip">;
export type OrderResult=Base&{type:"result";receipt?:OrderReceipt;host:string;session:string;id:string;target:string;status:OrderStatus};
export type TavernMessage=PublicMenu|OrderRequest|OrderResult|(Base&{type:"request"})|(Base&{type:"close";host:string;session:string;expiresAt?:number});
export type TavernOrder={checkout?:true;id:string;session:string;host:string;sender:string;playerName:string;tavernName:string;tavernId?:string;currency:string;at:number;status:OrderStatus;personId?:string;personName?:string;table?:string;tip?:number;updatedAt?:number;lines:{id:string;name:string;quantity:number;price:number;category?:TavernCategory;bookingId?:string;roomGuests?:number;nights?:number;arrivalLabel?:string;departureLabel?:string;result?:TavernResult}[];total:number};
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const text=(x:unknown,n=128):x is string=>typeof x==="string"&&x.length>0&&x.length<=n;
const ids=(x:unknown):x is string=>text(x)&&/^[A-Za-z0-9_-]+$/.test(x);
const finite=(x:unknown):x is number=>typeof x==="number"&&Number.isFinite(x);
const status=(x:unknown):x is OrderStatus=>orderStatuses.includes(x as OrderStatus);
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
  if(raw.type==="result"&&text(raw.target)&&status(raw.status)){const receipt=raw.receipt===undefined?undefined:normalizeReceipt(raw.receipt);return {...base,type:"result",host,session,id,target:raw.target,status:raw.status,...(receipt?{receipt}:{})};}
  if(raw.type!=="order"||raw.checkout!==undefined&&raw.checkout!==true||!finite(raw.at)||Math.abs(now-raw.at)>SESSION_MS||!Array.isArray(raw.lines)||!raw.lines.length||raw.lines.length>20)return;
  const seen=new Set<string>(),lines:OrderLine[]=[];
  for(const l of raw.lines){if(!record(l)||!ids(l.id)||seen.has(l.id)||typeof l.quantity!=="number"||!Number.isInteger(l.quantity)||l.quantity<1||l.quantity>99)return;if(l.nights!==undefined&&(raw.checkout!==true||typeof l.nights!=="number"||!Number.isInteger(l.nights)||l.nights<1||l.nights>365))return;seen.add(l.id);lines.push({id:l.id,quantity:l.quantity,...(l.nights===undefined?{}:{nights:l.nights})});}
  return {...base,type:"order",host,session,id,at:raw.at,lines,...(raw.checkout===true?{checkout:true as const}:{})};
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
 for(const line of request.lines){const item=menu.tavern.items.find(i=>i.id===line.id&&i.available);if(!item||line.nights!==undefined&&item.category!=="room"||request.checkout&&item.category==="room"&&line.nights===undefined)return;lines.push({id:item.id,name:item.name,quantity:item.category==="room"?roomUnits(item,line.quantity):line.quantity,price:item.price,category:item.category,...(item.category==="room"?{roomGuests:line.quantity,...(line.nights===undefined?{}:{nights:line.nights})}:{}),...(request.checkout&&item.result?{result:normalizeTavernResult(item.result)}:{})});}
 return {...(request.checkout?{checkout:true as const}:{}),id:request.id,session:menu.session,host:menu.host,sender,playerName:playerName.slice(0,100),tavernName:menu.tavern.name,tavernId:menu.tavern.id,currency:menu.tavern.currency,at:now,status:"received",lines,total:lines.reduce((n,l)=>n+orderLineTotal(l),0)};
}
export const orderKey=(order:Pick<TavernOrder,"sender"|"session"|"id">)=>JSON.stringify([order.sender,order.session,order.id]);
export function insertOrder(rows:TavernOrder[],order:TavernOrder,activeSession=order.session,protectedSessions:readonly string[]=[]):TavernOrder[]{
 if(rows.some(r=>orderKey(r)===orderKey(order)))return rows;
 if(rows.length>=MAX_ORDERS){const i=rows.findIndex(r=>terminalOrder(r.status)&&r.session!==activeSession&&!protectedSessions.includes(r.session));if(i<0)throw Error("orderLimit");rows=rows.filter((_,n)=>n!==i);}
 return [...rows,order];
}

// A session represents immutable commercial terms. Narrative and presentation
// updates can reuse it without invalidating carts or unacknowledged orders.
export function commercialSignature(t:Tavern){t=publicTavern(t);return JSON.stringify([t.id,t.currency,[...t.items].sort((a,b)=>a.id.localeCompare(b.id)).map(i=>[i.id,i.name,i.category,i.price,i.available,i.roomCapacity??null,i.roomCount??null,i.roomBilling??null,i.mealsIncluded??null,i.mealCourse??null,i.formula??null,i.result??null])]);}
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
  if(!record(r)||r.checkout!==undefined&&r.checkout!==true||!ids(r.id)||!ids(r.session)||!text(r.host)||!text(r.sender)||typeof r.playerName!=="string"||r.playerName.length>100||!text(r.tavernName,100)||(r.tavernId!==undefined&&!ids(r.tavernId))||!text(r.currency,12)||!int(r.at,0,8640000000000000)||!status(r.status)||!Array.isArray(r.lines)||r.lines.length<1||r.lines.length>20)throw Error("invalid");
  const lineIds=new Set<string>(),lines:TavernOrder["lines"]=r.lines.map(l=>{
   if(!record(l)||!ids(l.id)||lineIds.has(l.id)||!text(l.name,100)||!int(l.quantity,1,99)||!int(l.price,0,100000000))throw Error("invalid");
   if(l.category!==undefined&&!categories.includes(l.category as TavernCategory)||l.bookingId!==undefined&&(l.category!=="room"||!ids(l.bookingId))||l.roomGuests!==undefined&&(l.category!=="room"||!int(l.roomGuests,1,99)))throw Error("invalid");
   if(l.nights!==undefined&&(r.checkout!==true||l.category!=="room"||!int(l.nights,1,365))||r.checkout===true&&l.category==="room"&&l.nights===undefined||l.result!==undefined&&r.checkout!==true||l.arrivalLabel!==undefined&&(l.nights===undefined||!text(l.arrivalLabel,256))||l.departureLabel!==undefined&&(l.nights===undefined||!text(l.departureLabel,256)))throw Error("invalid");
   lineIds.add(l.id);return {id:l.id,name:l.name,quantity:l.quantity,price:l.price,...(l.nights===undefined?{}:{nights:l.nights}),...(l.result===undefined?{}:{result:normalizeTavernResult(l.result)}),...(l.arrivalLabel===undefined?{}:{arrivalLabel:l.arrivalLabel}),...(l.departureLabel===undefined?{}:{departureLabel:l.departureLabel}),...(l.category===undefined?{}:{category:l.category as TavernCategory}),...(l.bookingId===undefined?{}:{bookingId:l.bookingId}),...(l.roomGuests===undefined?{}:{roomGuests:l.roomGuests})};
  });
  const total=lines.reduce((n,l)=>n+orderLineTotal(l),0);if(r.total!==total)throw Error("invalid");
  if(r.personId!==undefined&&!ids(r.personId)||r.personName!==undefined&&!text(r.personName,100)||r.table!==undefined&&!text(r.table,80)||r.tip!==undefined&&!int(r.tip,0,100000000)||r.updatedAt!==undefined&&!int(r.updatedAt,r.at,8640000000000000))throw Error("invalid");
  const order:TavernOrder={...(r.checkout===true?{checkout:true as const}:{}),...(r.personId===undefined?{}:{personId:r.personId}),...(r.personName===undefined?{}:{personName:r.personName}),...(r.table===undefined?{}:{table:r.table}),...(r.tip===undefined?{}:{tip:r.tip}),...(r.updatedAt===undefined?{}:{updatedAt:r.updatedAt}),id:r.id,session:r.session,host:r.host,sender:r.sender,playerName:r.playerName,tavernName:r.tavernName,...(r.tavernId===undefined?{}:{tavernId:r.tavernId}),currency:r.currency,at:r.at,status:r.status,lines,total};
  const key=orderKey(order);if(seen.has(key))throw Error("invalid");seen.add(key);return order;
 });
}

export function orderLineTotal(line:Pick<TavernOrder["lines"][number],"quantity"|"price"|"nights">){return line.price*line.quantity*(line.nights??1);}
export function orderPayable(order:TavernOrder){return order.lines.filter(l=>l.category!=="room"||order.checkout===true).reduce((n,l)=>n+orderLineTotal(l),0)+(order.tip??0);}
export function checkoutReceipt(order:TavernOrder):OrderReceipt{return {currency:order.currency,total:order.total,lines:order.lines.map(l=>({id:l.id,name:l.name,quantity:l.quantity,price:l.price,...(l.category?{category:l.category}:{}),...(l.roomGuests===undefined?{}:{roomGuests:l.roomGuests}),...(l.nights===undefined?{}:{nights:l.nights}),...(l.arrivalLabel?{arrivalLabel:l.arrivalLabel}:{}),...(l.departureLabel?{departureLabel:l.departureLabel}:{}),...(l.result?{result:normalizeTavernResult(l.result)}:{})})),...(order.tip===undefined?{}:{tip:order.tip})};}
function normalizeReceipt(raw:unknown):OrderReceipt{if(!record(raw))throw Error("invalid");const order=normalizeOrders([{id:"receipt",session:"receipt",host:"gm",sender:"player",playerName:"",tavernName:"receipt",at:0,status:"received",checkout:true,currency:raw.currency,lines:raw.lines,total:raw.total,tip:raw.tip}])[0];return checkoutReceipt(order);}
export function orderTransitions(order:TavernOrder):readonly OrderStatus[]{
 switch(order.status){case "received":return order.checkout?["paid","accepted","rejected"]:["accepted","rejected"];case "accepted":return order.checkout?["paid","preparing","served","cancelled"]:["preparing","served","cancelled"];case "preparing":return order.checkout?["paid","served","cancelled"]:["served","cancelled"];case "served":return ["paid","cancelled"];case "paid":return ["refunded"];default:return [];}
}
export function transitionOrder(order:TavernOrder,next:OrderStatus,now=Date.now()):TavernOrder{
 if(!orderTransitions(order).includes(next)||next==="paid"&&order.lines.some(l=>l.category==="room"&&!l.bookingId))throw Error("orderTransition");
 return {...order,status:next,updatedAt:Math.max(now,order.updatedAt??order.at)};
}
export function orderResultCanAdvance(previous:OrderStatus,next:OrderStatus){
 if(previous===next)return false;
 const seen=new Set<OrderStatus>(),queue=[previous];
 while(queue.length){const current=queue.shift()!;if(seen.has(current))continue;seen.add(current);for(const candidate of orderTransitions({status:current} as TavernOrder)){if(candidate===next)return true;queue.push(candidate);}}
 return false;
}
