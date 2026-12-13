import {createFrameReceiver,MAX_LOGICAL_BYTES} from "./tavernFrames";
import {cartFits} from "./tavernCartAvailability";
import {readBookings,readCampaignClock} from "./tavernBookingStorage";
import {emptyBookingRegister} from "./tavernBookingModel";
import {consumeOrderStock} from "./tavernStockModel";
import {withTavernLock} from "./tavernLocalRepository";
import {grantOrder,publicOrder,readGrants,clearGrants} from "./tavernOrderAuthorization";
import {tavernActiveKey,parseNpcMarker,TAVERN_NPC_KEY} from "./tavernDialogueModel";
import {readTaverns} from "./tavernStorage";
import {readLifeRegister} from "./tavernLifeStorage";
import {subscribeSceneReady,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {listenForTavernDialogue,isDialogueToken} from "./tavernDialogueLive";
import {listenForTavernMedia,clearTavernPresentation} from "./tavernMediaLive";
import {listenForContestMessages} from "./tavernGameLive";
import OBR from "@owlbear-rodeo/sdk";
import {MODULE_IDS} from "../../core/constants/ids";
import {watchLocalModule} from "../../core/modules/localModuleBackground";
import {readPreferences} from "../../core/storage/preferences";
import {translate} from "../../i18n/translate";
import {TAVERN_CHANNEL,parseTavernMessage} from "./tavernTransport";
import {readMenu,receiveMenu,receiveMenuClose,readOrders,addOrder,storeResult,resultFor,sendTavern} from "./tavernLiveStorage";
export function setupTavernBackground(){
 if(!OBR.isAvailable)return;
 OBR.onReady(()=>{
 clearTavernPresentation();
 watchLocalModule(MODULE_IDS.TAVERN,()=>{
  const room=OBR.room.id;let active=true;
  const valid=()=>active&&OBR.isReady&&OBR.room.id===room&&readPreferences().moduleStates[MODULE_IDS.TAVERN]===true;
  const frames=createFrameReceiver(),rates=new Map<string,number>();let queue=Promise.resolve(),queued=0,epoch=0;
  clearGrants(localStorage,room);
  const offScene=subscribeSceneReady(()=>{epoch++;frames.clear();clearGrants(localStorage,room);});
  let lastRole:string|undefined;const offRole=subscribePlayerChange(p=>{if(lastRole!==undefined&&lastRole!==p.role){epoch++;frames.clear();clearGrants(localStorage,room);}lastRole=p.role;});
  void OBR.player.getRole().then(role=>{if(valid()&&lastRole===undefined)lastRole=role;}).catch(()=>undefined);
  const off=OBR.broadcast.onMessage(TAVERN_CHANNEL,event=>{
   if(!valid())return;
   const now=Date.now(),raw=frames.receive(event.data,room,event.connectionId,undefined,now),message=parseTavernMessage(raw,room,now,MAX_LOGICAL_BYTES);
   if(!message)return;
   const sender=event.connectionId,key=JSON.stringify([sender,message.type]),previous=rates.get(key);
   if(queued>=32||previous!==undefined&&now-previous<750)return;
   rates.set(key,now);if(rates.size>256)rates.delete(rates.keys().next().value!);
   const generation=epoch,current=()=>valid()&&epoch===generation;queued++;
   queue=queue.then(async()=>{
    if(!current()||!parseTavernMessage(message,room,Date.now(),MAX_LOGICAL_BYTES))return;
    const [players,role,connection]=await Promise.all([OBR.party.getPlayers(),OBR.player.getRole(),OBR.player.getConnectionId()]);
    if(!current())return;
    const player=players.find(p=>p.connectionId===sender);
    if(!player)return;
    if(role==="PLAYER"&&player.role==="GM"){
     if(message.type==="menu"&&message.host===sender)receiveMenu(room,message);
     if(message.type==="close"&&message.host===sender)receiveMenuClose(room,sender,message.session,message.expiresAt);
     if(message.type==="result"&&message.host===sender&&message.target===connection)storeResult(room,message);
    }
    if(role!=="GM"||player.role!=="PLAYER")return;
    const menu=readMenu(room,"host");
    if(message.type==="request"){if(menu?.host===connection&&localStorage.getItem(tavernActiveKey(room))===menu.tavern.id)await sendTavern({...menu,tavern:{...menu.tavern,items:menu.tavern.items.filter(i=>i.category!=="formula")}});return;}
    if(message.type!=="order"||message.host!==connection)return;
    const reject=()=>sendTavern({v:1,type:"result",room,host:connection,session:message.session,id:message.id,target:sender,status:"rejected"});
    const stored=await withTavernLock(room,async()=>{
    if(!current())return;
    const existing=readOrders(room).find(r=>r.sender===sender&&r.session===message.session&&r.id===message.id&&r.host===connection);
    if(existing)return {order:existing,isNew:false};
    const grant=readGrants(localStorage,room).find(g=>g.session===message.session&&g.host===connection&&g.sender===sender);
    const activeId=localStorage.getItem(tavernActiveKey(room));
    if(!activeId){return;}
    if(grant){
     if(grant.tavernId!==activeId||!await OBR.scene.isReady()||!current()){return;}
     const [item]=await OBR.scene.items.getItems([grant.itemId]);
     const marker=item&&parseNpcMarker(item.metadata[TAVERN_NPC_KEY]);
     if(!current()||!item||!isDialogueToken(item)||!item.visible||marker?.tavernId!==grant.tavernId||marker.personId!==grant.personId){return;}
    }
    const [freshRole,freshParty]=await Promise.all([OBR.player.getRole(),OBR.party.getPlayers()]);
    if(!current()||freshRole!=="GM"||!freshParty.some(p=>p.connectionId===sender&&p.role==="PLAYER"))return;
    if(localStorage.getItem(tavernActiveKey(room))!==activeId){return;}
    const tavern=readTaverns(room).establishments.find(t=>t.id===activeId);
    const fresh=readMenu(room,"host");
    const freshGrant=grant&&readGrants(localStorage,room).find(g=>g.session===grant.session&&g.sender===sender&&g.host===connection);
    const person=freshGrant&&readLifeRegister(room).establishments.find(e=>e.tavernId===activeId)?.people.find(p=>p.id===freshGrant.personId);
    const order=tavern&&(freshGrant&&person?grantOrder(freshGrant,message,sender,player.name,tavern,person):!grant&&fresh?.host===connection&&fresh.tavern.id===activeId?publicOrder(fresh,message,sender,player.name,tavern):undefined);
    if(!order){return;}
    try{const needsRooms=order.lines.some(l=>l.category==="room");if(order.checkout&&!cartFits(tavern!,new Set(order.lines.map(l=>l.id)),message.lines,needsRooms?readBookings(room):emptyBookingRegister(),needsRooms?readCampaignClock(room):null))return;consumeOrderStock(tavern!,order);return {order:addOrder(room,order),isNew:true};}catch{return;}
    });
    if(!current())return;
    if(!stored){await reject();return;}
    await sendTavern(resultFor(room,stored.order));
    if(current()&&stored.isNew)void OBR.notification.show(translate(readPreferences().language,"tavern.orderNotice"),"INFO").catch(()=>undefined);
   }).catch(error=>{if(current())console.warn("[Tavern broadcast]",error);}).finally(()=>{queued--;});
  });
  const offGames=listenForContestMessages(room,valid);
  const offMedia=listenForTavernMedia(room,valid);
  const offDialogue=listenForTavernDialogue(room,valid);
  return()=>{active=false;epoch++;frames.clear();clearGrants(localStorage,room);off();offScene();offRole();offGames();offMedia();offDialogue();};
 });
 });
}
