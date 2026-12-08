import {listenForTavernDialogue} from "./tavernDialogueLive";
import {listenForTavernMedia,clearTavernPresentation} from "./tavernMediaLive";
import {listenForContestMessages} from "./tavernGameLive";
import OBR from "@owlbear-rodeo/sdk";
import {MODULE_IDS} from "../../core/constants/ids";
import {watchLocalModule} from "../../core/modules/localModuleBackground";
import {readPreferences} from "../../core/storage/preferences";
import {translate} from "../../i18n/translate";
import {TAVERN_CHANNEL,parseTavernMessage,priceOrder,orderKey} from "./tavernTransport";
import {readMenu,receiveMenu,receiveMenuClose,readOrders,addOrder,storeResult,resultFor,sendTavern} from "./tavernLiveStorage";
export function setupTavernBackground(){
 if(!OBR.isAvailable)return;
 OBR.onReady(()=>{
 clearTavernPresentation();
 watchLocalModule(MODULE_IDS.TAVERN,()=>{
  const room=OBR.room.id;let active=true;
  const valid=()=>active&&OBR.isReady&&OBR.room.id===room&&readPreferences().moduleStates[MODULE_IDS.TAVERN]===true;
  const rates=new Map<string,number>();let queue=Promise.resolve();
  const off=OBR.broadcast.onMessage(TAVERN_CHANNEL,event=>{
   if(!valid())return;
   const now=Date.now(),message=parseTavernMessage(event.data,room,now);
   if(!message)return;
   const sender=event.connectionId,key=JSON.stringify([sender,message.type]),previous=rates.get(key);
   if(previous!==undefined&&now-previous<750)return;
   rates.set(key,now);if(rates.size>256)rates.delete(rates.keys().next().value!);
   queue=queue.then(async()=>{
    if(!valid()||!parseTavernMessage(message,room))return;
    const [players,role,connection]=await Promise.all([OBR.party.getPlayers(),OBR.player.getRole(),OBR.player.getConnectionId()]);
    if(!valid())return;
    const player=players.find(p=>p.connectionId===sender);
    if(!player)return;
    if(role==="PLAYER"&&player.role==="GM"){
     if(message.type==="menu"&&message.host===sender)receiveMenu(room,message);
     if(message.type==="close"&&message.host===sender)receiveMenuClose(room,sender,message.session,message.expiresAt);
     if(message.type==="result"&&message.host===sender&&message.target===connection)storeResult(room,message);
    }
    if(role!=="GM"||player.role!=="PLAYER")return;
    const menu=readMenu(room,"host");
    if(message.type==="request"){if(menu?.host===connection)await sendTavern(menu);return;}
    if(message.type!=="order"||message.host!==connection)return;
    const existing=readOrders(room).find(r=>r.sender===sender&&r.session===message.session&&r.id===message.id&&r.host===connection);
    if(existing){await sendTavern(resultFor(room,existing));return;}
    const reject=()=>sendTavern({v:1,type:"result",room,host:connection,session:message.session,id:message.id,target:sender,status:"rejected"});
    const order=menu&&priceOrder(menu,message,sender,player.name);
    if(!order){await reject();return;}
    if(!valid()||await OBR.player.getRole()!=="GM"||!valid())return;
    const fresh=readMenu(room,"host");if(!fresh||fresh.session!==order.session||fresh.host!==connection){await reject();return;}
    let stored;
    try{stored=addOrder(room,order);}catch{await reject();return;}
    await sendTavern(resultFor(room,stored));
    if(valid()&&orderKey(stored)===orderKey(order))void OBR.notification.show(translate(readPreferences().language,"tavern.orderNotice"),"INFO").catch(()=>undefined);
   }).catch(error=>{if(valid())console.warn("[Tavern broadcast]",error);});
  });
  const offGames=listenForContestMessages(room,valid);
  const offMedia=listenForTavernMedia(room,valid);
  const offDialogue=listenForTavernDialogue(room,valid);
  return()=>{active=false;off();offGames();offMedia();offDialogue();};
 });
 });
}
