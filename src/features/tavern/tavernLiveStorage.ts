import {planCheckoutBookings,settleCheckoutBookings} from "./tavernCheckoutModel";
import {readBookings,readCampaignClock,campaignDayLabel,BOOKING_EVENT} from "./tavernBookingStorage";
import {bookingStorageKey} from "./tavernBookingModel";
import {consumeOrderStock} from "./tavernStockModel";
import {readRegister,writeRegister,commitLocalChanges,withTavernLock} from "./tavernLocalRepository";
import {fragmentMessage,MAX_LOGICAL_BYTES} from "./tavernFrames";
import {publicCatalog,readGrants} from "./tavernOrderAuthorization";
import {tavernActiveKey} from "./tavernDialogueModel";
import {readLifeRegister} from "./tavernLifeStorage";
import {publicRumorsFor,publicEventsFor} from "./tavernLifeModel";
import OBR from "@owlbear-rodeo/sdk";
import {TAVERN_CHANNEL,checkoutReceipt,makeMenu,parseTavernMessage,insertOrder,orderKey,normalizeOrders,transitionOrder,orderResultCanAdvance,updatePublicMenu,acceptPublicMenu,SESSION_MS,type ClosedMenu,type PublicMenu,type TavernOrder,type OrderRequest,type OrderResult,type TavernMessage,type OrderStatus} from "./tavernTransport";
import {emptyTavernLibrary,normalizeTavernLibrary,tavernStorageKey,type Tavern} from "./tavernModel";
const prefix=(room:string)=>"fr.quentin.tactical-gm-suite/tavern-live/"+room+"/";
export const LIVE_EVENT="tgm-tavern-live";
export const CATALOG_STOCK_EVENT="tgm-tavern-stock";
export const liveKey=prefix;
const read=<T>(room:string,key:string,fallback:T):T=>{try{const raw=localStorage.getItem(prefix(room)+key);return raw===null?fallback:JSON.parse(raw) as T;}catch{return fallback;}};
function write(room:string,key:string,value:unknown){writeRegister(localStorage,prefix(room)+key,value);window.dispatchEvent(new Event(LIVE_EVENT));}
export const readMenu=(room:string,key:"host"|"menu"):PublicMenu|null=>{const parsed=parseTavernMessage(read(room,key,null),room,Date.now(),MAX_LOGICAL_BYTES);return parsed?.type==="menu"?parsed:null;};
export const storeMenu=(room:string,key:"host"|"menu",menu:PublicMenu|null)=>write(room,key,menu);
export const readOrders=(room:string):TavernOrder[]=>{return readRegister(localStorage,prefix(room)+"orders",()=>[],normalizeOrders);};
export function readOrdersForDisplay(room:string){try{return {orders:readOrders(room),ordersInvalid:false};}catch{return {orders:[],ordersInvalid:true};}}
function readClosed(room:string):ClosedMenu[]{const raw=read<unknown>(room,"closed",[]);return Array.isArray(raw)?raw.filter((x):x is ClosedMenu=>!!x&&typeof x.host==="string"&&typeof x.session==="string"&&typeof x.expiresAt==="number"&&x.expiresAt>Date.now()).slice(-64):[];}
export function receiveMenu(room:string,menu:PublicMenu){
 menu={...menu,tavern:publicCatalog(menu.tavern)};
 const old=readMenu(room,"menu");if(!acceptPublicMenu(old,menu,readClosed(room)))return;
 if(old&&(old.host!==menu.host||old.session!==menu.session))receiveMenuClose(room,old.host,old.session,old.expiresAt);
 storeMenu(room,"menu",menu);
}
export function receiveMenuClose(room:string,host:string,session:string,expiresAt?:number){const old=readMenu(room,"menu"),closed=readClosed(room);const expiry=expiresAt??(old?.session===session&&old.host===host?old.expiresAt:Date.now()+SESSION_MS);write(room,"closed",[...closed.filter(x=>x.host!==host||x.session!==session),{host,session,expiresAt:expiry}].slice(-64));if(old?.host===host&&old.session===session)storeMenu(room,"menu",null);}

export const readResults=(room:string):OrderResult[]=>{const rows=read<unknown>(room,"results",[]);return Array.isArray(rows)?rows.flatMap(r=>{const parsed=parseTavernMessage(r,room,Date.now(),MAX_LOGICAL_BYTES);return parsed?.type==="result"?[parsed]:[];}).slice(-50):[];};
export function storeResult(room:string,result:OrderResult){
 const rows=readResults(room),same=(r:OrderResult)=>r.id===result.id&&r.session===result.session&&r.host===result.host&&r.target===result.target;
 const previous=rows.find(same);if(previous&&!orderResultCanAdvance(previous.status,result.status))return;
 write(room,"results",[...rows.filter(r=>!same(r)),result].slice(-50));
}
// Caller holds the room transaction lock while validating and inserting.
export function addOrder(room:string,order:TavernOrder){
 const rows=readOrders(room),host=readMenu(room,"host"),next=insertOrder(rows,order,order.session,[...readGrants(localStorage,room).map(g=>g.session),...(host?[host.session]:[])]);if(next!==rows)write(room,"orders",next);
 return next.find(r=>orderKey(r)===orderKey(order))!;
}
export async function assertRole(room:string,role:"GM"|"PLAYER"){
 if(!OBR.isAvailable||!OBR.isReady||OBR.room.id!==room||await OBR.player.getRole()!==role||OBR.room.id!==room)throw Error("scope");
}
export async function sendTavern(message:TavernMessage){
 if(!OBR.isReady||OBR.room.id!==message.room||!parseTavernMessage(message,message.room,Date.now(),message.type==="menu"||message.type==="result"?MAX_LOGICAL_BYTES:undefined))throw Error("scope");
 const frames=message.type==="menu"||message.type==="result"?fragmentMessage(message,{room:message.room,host:message.host}):[message];
 for(const frame of frames){if(!OBR.isReady||OBR.room.id!==message.room)throw Error("scope");await OBR.broadcast.sendMessage(TAVERN_CHANNEL,frame,{destination:"REMOTE"});}
}
export async function prepareMenu(room:string,tavern:Tavern,valid=()=>true):Promise<PublicMenu>{
 return withTavernLock(room,async()=>{
 await assertRole(room,"GM");const host=await OBR.player.getConnectionId();
 if(!valid()||localStorage.getItem(tavernActiveKey(room))!==tavern.id)throw Error("scope");
 const life=readLifeRegister(room);
 const old=readMenu(room,"host"),last=read<number>(room,"lastMenuTime",0),now=Date.now();
 const stamp=typeof last==="number"&&Number.isSafeInteger(last)&&last<=now+1000?Math.max(now,last+1):now;
 const menu=updatePublicMenu(old,makeMenu(room,host,crypto.randomUUID(),publicCatalog(tavern),stamp,publicRumorsFor(life,tavern.id),publicEventsFor(life,tavern.id)));
 await assertRole(room,"GM");
 // Persist the authoritative snapshot before any remote order can arrive.
 if(!valid()||localStorage.getItem(tavernActiveKey(room))!==tavern.id||JSON.stringify(readMenu(room,"host"))!==JSON.stringify(old))throw Error("scope");
 const fresh=readRegister(localStorage,tavernStorageKey(room),emptyTavernLibrary,normalizeTavernLibrary).establishments.find(t=>t.id===tavern.id);if(!fresh||JSON.stringify(fresh)!==JSON.stringify(tavern))throw Error("scope");
 commitLocalChanges(localStorage,new Map([[prefix(room)+"lastMenuTime",JSON.stringify(menu.expiresAt-SESSION_MS)],[prefix(room)+"host",JSON.stringify(menu)]]));window.dispatchEvent(new Event(LIVE_EVENT));
 return menu;
 });
}
export async function publishMenu(room:string,tavern:Tavern){await sendTavern(await prepareMenu(room,tavern));}
export async function closeMenu(room:string){
 const {menu,host}=await withTavernLock(room,async()=>{await assertRole(room,"GM");const host=await OBR.player.getConnectionId();await assertRole(room,"GM");const menu=readMenu(room,"host");storeMenu(room,"host",null);return {menu,host};});
 if(menu&&menu.host===host)await sendTavern({v:1,type:"close",room,host:menu.host,session:menu.session,expiresAt:menu.expiresAt});
}
export const resultFor=(room:string,order:TavernOrder):OrderResult=>({v:1,type:"result",room,host:order.host,session:order.session,id:order.id,target:order.sender,status:order.status,...(order.checkout?{receipt:checkoutReceipt(order)}:{})});
export async function decideOrder(room:string,order:TavernOrder,status:OrderStatus){
 await assertRole(room,"GM");const host=await OBR.player.getConnectionId();
 await assertRole(room,"GM");
 const next=await withTavernLock(room,async()=>{
  await assertRole(room,"GM");const rows=readOrders(room),current=rows.find(r=>orderKey(r)===orderKey(order));
  if(!current||current.host!==order.host||current.status!==order.status)throw Error("scope");
  const changes=new Map<string,string>();let prepared=current,stockChanged=false,bookingsChanged=false;
  const firstValidation=current.status==="received"&&(status==="accepted"||status==="paid");
  if(firstValidation&&current.tavernId){
   const library=readRegister(localStorage,tavernStorageKey(room),emptyTavernLibrary,normalizeTavernLibrary),place=library.establishments.find(t=>t.id===current.tavernId);
   if(!place)throw Error("stockConflict");
   if(current.checkout&&current.lines.some(l=>l.category==="room")){
    const clock=readCampaignClock(room),plan=planCheckoutBookings(readBookings(room),place,current,clock,day=>clock?campaignDayLabel(clock,day):"");
    prepared=plan.order;const register=settleCheckoutBookings(plan.register,prepared,status);
    changes.set(bookingStorageKey(room),JSON.stringify(register));bookingsChanged=true;
   }
   const changed=consumeOrderStock(place,prepared);
   if(changed!==place){changes.set(tavernStorageKey(room),JSON.stringify(normalizeTavernLibrary({...library,establishments:library.establishments.map(t=>t.id===place.id?changed:t)})));stockChanged=true;}
  }else if(current.checkout&&current.lines.some(l=>l.category==="room")&&["paid","cancelled","refunded"].includes(status)){
   const register=settleCheckoutBookings(readBookings(room),current,status);
   changes.set(bookingStorageKey(room),JSON.stringify(register));bookingsChanged=true;
  }
  const next=transitionOrder(prepared,status),updated=normalizeOrders(rows.map(r=>orderKey(r)===orderKey(next)?next:r));
  changes.set(prefix(room)+"orders",JSON.stringify(updated));
  commitLocalChanges(localStorage,changes);
  if(stockChanged)window.dispatchEvent(new Event(CATALOG_STOCK_EVENT));
  if(bookingsChanged)window.dispatchEvent(new Event(BOOKING_EVENT));
  window.dispatchEvent(new Event(LIVE_EVENT));return next;
 });
 // A delivery failure must not undo the decision. Retrying the original order
 // retrieves the stored decision while the original session is still valid.
 try{if(next.host===host)await sendTavern(resultFor(room,next));}catch(error){console.warn("[Tavern result]",error);}
}
export async function submitOrder(request:OrderRequest){
 await assertRole(request.room,"PLAYER");await sendTavern(request);
}

export function readPendingOrder(room:string,connection:string):OrderRequest|null{
 const raw=read<unknown>(room,"pending",null);if(!raw||typeof raw!=="object"||!("connection" in raw)||raw.connection!==connection||!("request" in raw))return null;
 const parsed=parseTavernMessage(raw.request,room);return parsed?.type==="order"?parsed:null;
}
export function savePendingOrder(room:string,connection:string,request:OrderRequest|null){
 if(!connection)throw Error("scope");if(request&&!parseTavernMessage(request,room))throw Error("scope");
 if(request)write(room,"pending",{connection,request});else{const raw=read<unknown>(room,"pending",null);if(raw&&typeof raw==="object"&&"connection" in raw&&raw.connection===connection)write(room,"pending",null);}
}

export async function editOrderBill(room:string,order:TavernOrder,table:string,tip:number){
 await withTavernLock(room,async()=>{
  await assertRole(room,"GM");const rows=readOrders(room),current=rows.find(r=>orderKey(r)===orderKey(order));
  if(!current||current.status!==order.status||!["received","accepted","preparing","served"].includes(current.status))throw Error("scope");
  const next={...current,table:table.trim()||undefined,tip,updatedAt:Math.max(Date.now(),current.updatedAt??current.at)};
  write(room,"orders",normalizeOrders(rows.map(r=>orderKey(r)===orderKey(next)?next:r)));
 });
}
