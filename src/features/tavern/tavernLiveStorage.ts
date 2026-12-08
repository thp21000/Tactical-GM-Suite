import {readLifeRegister} from "./tavernLifeStorage";
import {publicRumorsFor,publicEventsFor} from "./tavernLifeModel";
import OBR from "@owlbear-rodeo/sdk";
import {TAVERN_CHANNEL,makeMenu,parseTavernMessage,insertOrder,orderKey,type PublicMenu,type TavernOrder,type OrderRequest,type OrderResult,type TavernMessage,type OrderStatus} from "./tavernTransport";
import type {Tavern} from "./tavernModel";
const prefix=(room:string)=>"fr.quentin.tactical-gm-suite/tavern-live/"+room+"/";
export const LIVE_EVENT="tgm-tavern-live";
export const liveKey=prefix;
const read=<T>(room:string,key:string,fallback:T):T=>{try{const raw=localStorage.getItem(prefix(room)+key);return raw===null?fallback:JSON.parse(raw) as T;}catch{return fallback;}};
function write(room:string,key:string,value:unknown){localStorage.setItem(prefix(room)+key,JSON.stringify(value));window.dispatchEvent(new Event(LIVE_EVENT));}
export const readMenu=(room:string,key:"host"|"menu"):PublicMenu|null=>{const parsed=parseTavernMessage(read(room,key,null),room);return parsed?.type==="menu"?parsed:null;};
export const storeMenu=(room:string,key:"host"|"menu",menu:PublicMenu|null)=>write(room,key,menu);
export const readOrders=(room:string):TavernOrder[]=>{const rows=read<unknown>(room,"orders",[]);return Array.isArray(rows)?rows:[];};
export const readResults=(room:string):OrderResult[]=>{const rows=read<unknown>(room,"results",[]);return Array.isArray(rows)?rows:[];};
export function storeResult(room:string,result:OrderResult){
 const rows=readResults(room),same=(r:OrderResult)=>r.id===result.id&&r.session===result.session&&r.host===result.host&&r.target===result.target;
 const previous=rows.find(same);if(previous&&previous.status!=="received")return;
 write(room,"results",[...rows.filter(r=>!same(r)),result].slice(-50));
}
export function addOrder(room:string,order:TavernOrder){
 const rows=readOrders(room),next=insertOrder(rows,order);if(next!==rows)write(room,"orders",next);
 return next.find(r=>orderKey(r)===orderKey(order))!;
}
export async function assertRole(room:string,role:"GM"|"PLAYER"){
 if(!OBR.isAvailable||!OBR.isReady||OBR.room.id!==room||await OBR.player.getRole()!==role||OBR.room.id!==room)throw Error("scope");
}
export async function sendTavern(message:TavernMessage){
 if(!OBR.isReady||OBR.room.id!==message.room||!parseTavernMessage(message,message.room))throw Error("scope");
 await OBR.broadcast.sendMessage(TAVERN_CHANNEL,message,{destination:"REMOTE"});
}
export async function publishMenu(room:string,tavern:Tavern){
 await assertRole(room,"GM");const host=await OBR.player.getConnectionId();
 const life=readLifeRegister(room);
 const menu=makeMenu(room,host,crypto.randomUUID(),tavern,Date.now(),publicRumorsFor(life,tavern.id),publicEventsFor(life,tavern.id));
 await assertRole(room,"GM");
 // Persist the authoritative snapshot before any remote order can arrive.
 const old=readMenu(room,"host");storeMenu(room,"host",menu);
 try{await sendTavern(menu);}catch(error){if(readMenu(room,"host")?.session===menu.session)storeMenu(room,"host",old);throw error;}
}
export async function closeMenu(room:string){
 await assertRole(room,"GM");const menu=readMenu(room,"host");
 storeMenu(room,"host",null);if(menu&&menu.host===await OBR.player.getConnectionId())await sendTavern({v:1,type:"close",room,host:menu.host,session:menu.session});
}
export const resultFor=(room:string,order:TavernOrder):OrderResult=>({v:1,type:"result",room,host:order.host,session:order.session,id:order.id,target:order.sender,status:order.status});
export async function decideOrder(room:string,order:TavernOrder,status:Exclude<OrderStatus,"received">){
 await assertRole(room,"GM");const host=await OBR.player.getConnectionId();if(host!==order.host)throw Error("scope");
 await assertRole(room,"GM");
 const rows=readOrders(room),current=rows.find(r=>orderKey(r)===orderKey(order));
 if(!current||current.host!==host||current.status!=="received")throw Error("scope");
 const next={...current,status};write(room,"orders",rows.map(r=>orderKey(r)===orderKey(next)?next:r));
 // A delivery failure must not undo the decision. Retrying the original order
 // retrieves the stored decision while the original session is still valid.
 try{await sendTavern(resultFor(room,next));}catch(error){console.warn("[Tavern result]",error);}
}
export async function submitOrder(request:OrderRequest){
 await assertRole(request.room,"PLAYER");await sendTavern(request);
}
