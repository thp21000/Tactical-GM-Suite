import {inferDialogueVoice} from "./tavernDialogueSpeech";
import {APP_VERSION} from "../../core/constants/version";
import {fragmentMessage,MAX_LOGICAL_BYTES} from "./tavernFrames";
import {withTavernLock} from "./tavernLocalRepository";
import {cartAvailability,cartFits} from "./tavernCartAvailability";
import {readBookings,readCampaignClock} from "./tavernBookingStorage";
import {emptyBookingRegister} from "./tavernBookingModel";
import {issueGrant,scopedCatalog,conversationCatalog,isMenuTopic,clearGrants,readGrants,grantOrder} from "./tavernOrderAuthorization";
import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {subscribeSceneReady,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {getTacticalTokenContextKeyFilters,isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {readPreferences} from "../../core/storage/preferences";
import {translate} from "../../i18n/translate";
import {readTaverns} from "./tavernStorage";
import {readLifeRegister} from "./tavernLifeStorage";
import {type PublicMenu,type OrderLine,type OrderRequest} from "./tavernTransport";
import {addOrder,assertRole} from "./tavernLiveStorage";
import {consumeOrderStock} from "./tavernStockModel";
import {TAVERN_NPC_KEY,DIALOGUE_CHANNEL,DIALOGUE_MODAL,DIALOGUE_CONTEXT,tavernActiveKey,parseNpcMarker,parseDialogueMessage,dialogueAnswer,type DialogueRequest,type DialogueReply,type Answer} from "./tavernDialogueModel";
const unavailable=():Answer=>({kind:"unavailable"});
export function isDialogueToken(item:Item){return isSupportedTacticalTokenItem(item)&&!!parseNpcMarker(item.metadata[TAVERN_NPC_KEY]);}
// GM authoritative lookup. The private library is never read by a player client.
export async function resolveDialogue(request:DialogueRequest,host:string,player:boolean,valid:()=>boolean,sender?:string):Promise<Answer>{
 if(!valid()||await OBR.player.getRole()!=="GM"||!await OBR.scene.isReady()||!valid())return unavailable();
 const [item]=await OBR.scene.items.getItems([request.item]);
 if(!valid()||!item||!isDialogueToken(item)||player&&!item.visible)return unavailable();
 const marker=parseNpcMarker(item.metadata[TAVERN_NPC_KEY])!;
 const active=()=>valid()&&localStorage.getItem(tavernActiveKey(request.room))===marker.tavernId;
 if(!active())return unavailable();
 const tavern=readTaverns(request.room).establishments.find(t=>t.id===marker.tavernId);
 const entry=readLifeRegister(request.room).establishments.find(e=>e.tavernId===marker.tavernId);
 const person=entry?.people.find(p=>p.id===marker.personId);
 if(!tavern||!entry||!person?.present||!active())return unavailable();
 if(request.question.topic==="availability"){
  const q=request.question,client=player?sender:host;
  if(!client||!q.lines||!q.choice||!q.session)return unavailable();
  return withTavernLock(request.room,async()=>{
   if(!active()||await OBR.player.getRole()!=="GM"||!active())return unavailable();
   const freshTavern=readTaverns(request.room).establishments.find(t=>t.id===marker.tavernId),freshPerson=readLifeRegister(request.room).establishments.find(e=>e.tavernId===marker.tavernId)?.people.find(p=>p.id===marker.personId);
   const grant=readGrants(localStorage,request.room).find(g=>g.conversation&&g.session===q.session&&g.host===host&&g.sender===client&&g.itemId===request.item&&g.tavernId===marker.tavernId&&g.personId===marker.personId);
   if(!freshTavern||!freshPerson||!grant||!active())return unavailable();
   const scoped=conversationCatalog(freshTavern,freshPerson);if(!scoped||!q.lines!.every(l=>scoped.items.some(i=>i.id===l.id)))return unavailable();
   const needsRooms=q.lines!.some(l=>freshTavern.items.some(i=>i.id===l.id&&i.category==="room"));
   return {kind:"availability" as const,availability:cartAvailability(freshTavern,new Set(scoped.items.map(i=>i.id)),q.lines!,q.choice!,needsRooms?readBookings(request.room):emptyBookingRegister(),needsRooms?readCampaignClock(request.room):null)};
  });
 }
 const answer=dialogueAnswer(entry,person,request.question);
 const style={theme:tavern.appearance?.theme??"rustic" as const,standing:tavern.standing};
 if(answer)return {...answer,style,...(answer.kind==="intro"?{voice:inferDialogueVoice(person.personality,person.mood)}:{})};
 // Filter before serialization; private consultations never publish a global menu.
 const topic=request.question.topic;if(!isMenuTopic(topic))return unavailable();
 const scoped=scopedCatalog(tavern,person,topic);if(!scoped||!active())return unavailable();
 if(player&&!sender)return unavailable();
 const menu=await withTavernLock(request.room,async()=>{
  if(!active()||await OBR.player.getRole()!=="GM"||!active())throw Error("scope");
  const freshTavern=readTaverns(request.room).establishments.find(t=>t.id===marker.tavernId),freshPerson=readLifeRegister(request.room).establishments.find(e=>e.tavernId===marker.tavernId)?.people.find(p=>p.id===marker.personId);
  if(!freshTavern||!freshPerson||JSON.stringify(freshTavern)!==JSON.stringify(tavern)||JSON.stringify(freshPerson)!==JSON.stringify(person))throw Error("scope");
  return issueGrant(localStorage,request.room,host,player?sender!:host,request.item,freshTavern,freshPerson,topic,Date.now(),crypto.randomUUID(),true);
 });
 return {kind:"menu",style,menu,conversation:true};
}
// GM consultations use the same validated order ledger, without sending a fake player request.
export async function submitGmDialogueOrder(room:string,itemId:string,menu:PublicMenu,lines:OrderLine[],valid:()=>boolean){
 return withTavernLock(room,async()=>{
  await assertRole(room,"GM");const host=await OBR.player.getConnectionId();
  if(!valid()||menu.host!==host||!await OBR.scene.isReady())throw Error("scope");
  const [item]=await OBR.scene.items.getItems([itemId]);
  const marker=item&&parseNpcMarker(item.metadata[TAVERN_NPC_KEY]);
  if(!valid()||!item||!isDialogueToken(item)||!marker||localStorage.getItem(tavernActiveKey(room))!==marker.tavernId)throw Error("scope");
  const tavern=readTaverns(room).establishments.find(t=>t.id===marker.tavernId),person=readLifeRegister(room).establishments.find(e=>e.tavernId===marker.tavernId)?.people.find(p=>p.id===marker.personId);
  const grant=readGrants(localStorage,room).find(g=>g.session===menu.session&&g.host===host&&g.sender===host&&g.itemId===itemId&&g.conversation);
  const party=await OBR.party.getPlayers();await assertRole(room,"GM");
  if(!valid()||!tavern||!person||!grant)throw Error("scope");
  const request:OrderRequest={v:1,type:"order",checkout:true,room,host,session:menu.session,id:crypto.randomUUID(),at:Date.now(),lines};
  const order=grantOrder(grant,request,host,party.find(p=>p.connectionId===host)?.name??"GM",tavern,person);
  if(!order)throw Error("scope");const needsRooms=order.lines.some(l=>l.category==="room");
  if(!cartFits(tavern,new Set(order.lines.map(l=>l.id)),lines,needsRooms?readBookings(room):emptyBookingRegister(),needsRooms?readCampaignClock(room):null))throw Error("bookingConflict");
  consumeOrderStock(tavern,order);return addOrder(room,order);
 });
}
let menuQueue=Promise.resolve();
export function listenForTavernDialogue(room:string,valid:()=>boolean){
 let alive=true,epoch=0,roleRevision=0,clickRevision=0;
 const current=()=>alive&&valid(),rates=new Map<string,number>(),inFlight=new Set<string>();
 const close=()=>{void OBR.modal.close(DIALOGUE_MODAL).catch(()=>undefined);void OBR.popover.close(DIALOGUE_MODAL).catch(()=>undefined);};
 const offScene=subscribeSceneReady(()=>{epoch++;clearGrants(localStorage,room);close();});
 const offPlayer=subscribePlayerChange(p=>{if(lastRole!==undefined&&p.role!==lastRole){epoch++;clearGrants(localStorage,room);close();}lastRole=p.role;});
 let lastRole:string|undefined;
 void OBR.player.getRole().then(r=>{if(current()&&lastRole===undefined)lastRole=r;}).catch(()=>undefined);
 const install=()=>{
  const revision=++roleRevision;
  menuQueue=menuQueue.catch(()=>undefined).then(async()=>{
   await OBR.contextMenu.remove(DIALOGUE_CONTEXT).catch(()=>undefined);
   if(!current()||revision!==roleRevision)return;
   await OBR.contextMenu.create({id:DIALOGUE_CONTEXT,icons:[{icon:import.meta.env.BASE_URL+"assets/tavern/dialogue.svg",label:translate(readPreferences().language,"tavern.talk"),filter:{min:1,max:1,roles:["GM","PLAYER"],every:[...getTacticalTokenContextKeyFilters(),{key:["metadata",TAVERN_NPC_KEY],operator:"!=",value:undefined}]}}],onClick:async context=>{
    const item=context.items[0];if(!current()||context.items.length!==1||!item||!isDialogueToken(item))return;
    const generation=epoch,click=++clickRevision,clickValid=()=>current()&&epoch===generation&&clickRevision===click;
    try{
     if(!await OBR.scene.isReady()||!clickValid())return;
     const [fresh]=await OBR.scene.items.getItems([item.id]);const role=await OBR.player.getRole();
     if(!clickValid()||!fresh||!isDialogueToken(fresh)||role==="PLAYER"&&!fresh.visible)return;
     const url=new URL(import.meta.env.BASE_URL,window.location.origin);url.searchParams.set("view","tavern-dialogue");url.searchParams.set("v",APP_VERSION);url.searchParams.set("item",fresh.id);
     await Promise.all([OBR.modal.close(DIALOGUE_MODAL).catch(()=>undefined),OBR.popover.close(DIALOGUE_MODAL).catch(()=>undefined)]);
     if(!clickValid())return;
     if(role==="GM"){
      const [width,height]=await Promise.all([OBR.viewport.getWidth(),OBR.viewport.getHeight()]);
      if(!clickValid())return;
      url.searchParams.set("presentation","popover");
      await OBR.popover.open({id:DIALOGUE_MODAL,url:url.href,width:Math.min(440,Math.max(180,width-24)),height:Math.min(680,Math.max(180,height-32)),anchorReference:"POSITION",anchorPosition:{left:Math.max(12,width-16),top:Math.max(12,height/2)},anchorOrigin:{horizontal:"RIGHT",vertical:"CENTER"},transformOrigin:{horizontal:"RIGHT",vertical:"CENTER"},hidePaper:true,disableClickAway:true});
     }else await OBR.modal.open({id:DIALOGUE_MODAL,url:url.href,fullScreen:true,hideBackdrop:true,hidePaper:true});
     if(!current()||epoch!==generation)close();
    }catch(error){if(current())console.warn("[Tavern dialogue modal]",error);}
   }});
  }).catch(error=>{if(current())console.warn("[Tavern dialogue menu]",error);});
 };
 install();
 const off=OBR.broadcast.onMessage(DIALOGUE_CHANNEL,event=>{
  if(!current())return;const request=parseDialogueMessage(event.data,room),sender=event.connectionId;
  if(request?.type!=="ask")return;
  const now=Date.now(),last=rates.get(sender);
  if(last!==undefined&&now-last<300||inFlight.has(sender)||inFlight.size>=16)return;
  rates.set(sender,now);if(rates.size>256)rates.delete(rates.keys().next().value!);
  inFlight.add(sender);const generation=epoch,guard=()=>current()&&generation===epoch;
  void (async()=>{
   try{
    const [role,self,party]=await Promise.all([OBR.player.getRole(),OBR.player.getConnectionId(),OBR.party.getPlayers()]);
    if(!guard()||role!=="GM"||request.host&&request.host!==self||!party.some(p=>p.connectionId===sender&&p.role==="PLAYER"))return;
    // Do not respond from a GM without the active linked establishment.
    const [item]=await OBR.scene.items.getItems([request.item]);if(!guard()||!item||!isDialogueToken(item)||!item.visible)return;
    const marker=parseNpcMarker(item.metadata[TAVERN_NPC_KEY])!;
    if(localStorage.getItem(tavernActiveKey(room))!==marker.tavernId)return;
    let answer:Answer;try{answer=await resolveDialogue(request,self,true,guard,sender);}catch{answer=unavailable();}
    if(!guard()||await OBR.player.getRole()!=="GM"||!guard())return;
    const reply:DialogueReply={...request,type:"reply",host:self,target:sender,answer};
    let clean=parseDialogueMessage(reply,room,Date.now(),MAX_LOGICAL_BYTES);
    if(!clean)clean=parseDialogueMessage({...reply,answer:unavailable()},room);
    if(clean&&guard())for(const frame of fragmentMessage(clean,{room,host:self,target:sender,request:request.request})){if(!guard())break;await OBR.broadcast.sendMessage(DIALOGUE_CHANNEL,frame,{destination:"REMOTE"});}
   }catch(error){if(guard())console.warn("[Tavern dialogue]",error);}
   finally{inFlight.delete(sender);}
  })();
 });
 return()=>{alive=false;epoch++;roleRevision++;off();offScene();offPlayer();close();menuQueue=menuQueue.catch(()=>undefined).then(()=>OBR.contextMenu.remove(DIALOGUE_CONTEXT).catch(()=>undefined));};
}
