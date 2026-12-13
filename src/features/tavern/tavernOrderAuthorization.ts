import {staffCan,staffJobFor,menuCategories} from "./tavernStaff.ts";
import {commercialSignature,makeMenu,priceOrder,type PublicMenu,type OrderRequest} from "./tavernTransport.ts";
import {publicTavern,type Tavern} from "./tavernModel.ts";
import type {TavernPerson} from "./tavernLifeModel.ts";
export const GRANT_TTL=10*60*1000,MAX_GRANTS=32;
export const grantKey=(room:string)=>"fr.quentin.tactical-gm-suite/tavern-order-grants/"+room;
export type MenuTopic="menu"|"drinks"|"meals"|"lodging";
export function isMenuTopic(topic:string):topic is MenuTopic{return topic==="menu"||topic==="drinks"||topic==="meals"||topic==="lodging";}
export const publicCatalog=(tavern:Tavern):Tavern=>{const visible=publicTavern(tavern);return {...visible,items:visible.items.filter(i=>i.category!=="formula")};}
export function scopedCatalog(tavern:Tavern,person:TavernPerson,topic:MenuTopic):Tavern|undefined{
 if(!person.present||!staffCan(person,topic))return;
 const categories=menuCategories(topic);if(!categories)return;
 const job=staffJobFor(person);
 const visible=publicTavern(tavern);return {...visible,items:visible.items.filter(i=>categories.includes(i.category)&&(i.category!=="formula"||job==="server"||job==="innkeeper"))};
}
export function conversationCatalog(tavern:Tavern,person:TavernPerson):Tavern|undefined{
 const authorized=new Set<string>();for(const topic of ["menu","drinks","meals","lodging"] as const){const scoped=scopedCatalog(tavern,person,topic);for(const item of scoped?.items??[])authorized.add(item.id);}
 if(!person.present||!["menu","drinks","meals","lodging"].some(topic=>staffCan(person,topic as MenuTopic)))return;
 const visible=publicTavern(tavern);return {...visible,items:visible.items.filter(i=>authorized.has(i.id))};
}
export type OrderGrant={conversation?:true;session:string;host:string;sender:string;tavernId:string;personId:string;itemId:string;topic:MenuTopic;expiresAt:number;signature:string};
type Store=Pick<Storage,"getItem"|"setItem"|"removeItem">;
const text=(v:unknown,n=128):v is string=>typeof v==="string"&&v.length>0&&v.length<=n;
const id=(v:unknown):v is string=>text(v)&&/^[A-Za-z0-9_-]+$/.test(v);
function validGrant(v:unknown,now:number):v is OrderGrant{
 if(!v||typeof v!=="object")return false;
 const g=v as OrderGrant;
 return id(g.session)&&text(g.host)&&text(g.sender)&&id(g.tavernId)&&id(g.personId)&&text(g.itemId)&&isMenuTopic(g.topic)&&(g.conversation===undefined||g.conversation===true)&&Number.isSafeInteger(g.expiresAt)&&g.expiresAt>now&&g.expiresAt<=now+GRANT_TTL&&text(g.signature,512*1024);
}
export function readGrants(store:Store,room:string,now=Date.now()):OrderGrant[]{
 try{const raw=JSON.parse(store.getItem(grantKey(room))??"[]");return Array.isArray(raw)?raw.filter((v:unknown)=>validGrant(v,now)).slice(-MAX_GRANTS):[];}catch{return [];}
}
export function clearGrants(store:Store,room:string){store.removeItem(grantKey(room));}
export function issueGrant(store:Store,room:string,host:string,sender:string,itemId:string,tavern:Tavern,person:TavernPerson,topic:MenuTopic,now=Date.now(),session:string=crypto.randomUUID(),conversation=false):PublicMenu{
 if(!scopedCatalog(tavern,person,topic))throw Error("scope");
 const scoped=conversation?conversationCatalog(tavern,person):scopedCatalog(tavern,person,topic);if(!scoped)throw Error("scope");
 const menu={...makeMenu(room,host,session,scoped,now),expiresAt:now+GRANT_TTL};
 const grant:OrderGrant={...(conversation?{conversation:true as const}:{}),session,host,sender,tavernId:tavern.id,personId:person.id,itemId,topic,expiresAt:menu.expiresAt,signature:commercialSignature(menu.tavern)};
 if(!validGrant(grant,now))throw Error("scope");
 const rows=readGrants(store,room,now);
 const reusable=conversation?rows.find(g=>g.conversation&&g.host===host&&g.sender===sender&&g.tavernId===tavern.id&&g.personId===person.id&&g.itemId===itemId&&g.signature===grant.signature):undefined;
 if(reusable)return {...menu,session:reusable.session,expiresAt:reusable.expiresAt};
 // Revoke the previous view of the same NPC/topic; never evict a valid
 // grant merely to admit another player's request.
 const next=rows.filter(g=>!(g.host===host&&g.sender===sender&&g.tavernId===tavern.id&&g.personId===person.id&&g.itemId===itemId&&(conversation?g.conversation===true:!g.conversation&&g.topic===topic)));
 if(next.some(g=>g.session===session)||next.length>=MAX_GRANTS||next.reduce((n,g)=>n+g.signature.length,grant.signature.length)>512*1024)throw Error("scope");
 store.setItem(grantKey(room),JSON.stringify([...next,grant]));return menu;
}
export function grantOrder(grant:OrderGrant,request:OrderRequest,sender:string,name:string,tavern:Tavern,person:TavernPerson,now=Date.now()){
 if(!validGrant(grant,now)||grant.host!==request.host||grant.session!==request.session||grant.sender!==sender||grant.tavernId!==tavern.id||grant.personId!==person.id)return;
 const scoped=grant.conversation?conversationCatalog(tavern,person):scopedCatalog(tavern,person,grant.topic);
 if(!scoped||commercialSignature(scoped)!==grant.signature)return;
 try{const menu={...makeMenu(request.room,grant.host,grant.session,scoped,now),expiresAt:grant.expiresAt};
 const order=priceOrder(menu,request,sender,name,now);return order?{...order,personId:person.id,personName:person.name}:undefined;}catch{return;}
}
export function publicOrder(menu:PublicMenu,request:OrderRequest,sender:string,name:string,tavern:Tavern,now=Date.now()){
 const scoped=publicCatalog(tavern),published=publicCatalog(menu.tavern);
 if(commercialSignature(scoped)!==commercialSignature(published))return;
 return priceOrder({...menu,tavern:published},request,sender,name,now);
}
