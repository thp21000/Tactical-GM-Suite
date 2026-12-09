import {staffCan,staffJobFor,menuCategories} from "./tavernStaff";
import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {subscribeSceneReady,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {getTacticalTokenContextKeyFilters,isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {readPreferences} from "../../core/storage/preferences";
import {translate} from "../../i18n/translate";
import {readTaverns} from "./tavernStorage";
import {readLifeRegister} from "./tavernLifeStorage";
import {prepareMenu} from "./tavernLiveStorage";
import {makeMenu} from "./tavernTransport";
import {TAVERN_NPC_KEY,DIALOGUE_CHANNEL,DIALOGUE_MODAL,DIALOGUE_CONTEXT,tavernActiveKey,parseNpcMarker,parseDialogueMessage,dialogueAnswer,type DialogueRequest,type DialogueReply,type Answer} from "./tavernDialogueModel";
const unavailable=():Answer=>({kind:"unavailable"});
export function isDialogueToken(item:Item){return isSupportedTacticalTokenItem(item)&&!!parseNpcMarker(item.metadata[TAVERN_NPC_KEY]);}
// GM authoritative lookup. The private library is never read by a player client.
export async function resolveDialogue(request:DialogueRequest,host:string,player:boolean,valid:()=>boolean):Promise<Answer>{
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
 const answer=dialogueAnswer(entry,person,request.question);
 const style={theme:tavern.appearance?.theme??"rustic" as const,standing:tavern.standing};
 if(answer)return {...answer,style};
 // Only a staff member's menu question may enter this branch. Existing
 // published sessions are reused, so opening the same menu does not clear carts.
 const topic=request.question.topic;if(topic!=="menu"&&topic!=="drinks"&&topic!=="meals"&&topic!=="lodging")return unavailable();
 const allowed=menuCategories(topic);if(!allowed||!staffCan(person,topic))return unavailable();
 const stillPresent=()=>{if(!active())return false;const fresh=readLifeRegister(request.room).establishments.find(e=>e.tavernId===marker.tavernId)?.people.find(p=>p.id===marker.personId);return fresh?.present===true&&staffCan(fresh,topic)&&JSON.stringify(readTaverns(request.room).establishments.find(t=>t.id===marker.tavernId))===JSON.stringify(tavern);};
 const snapshot=player?await prepareMenu(request.room,tavern,true,stillPresent):makeMenu(request.room,host,crypto.randomUUID(),tavern);
 if(!stillPresent())return unavailable();
 const {rumors,events,...menu}=snapshot;void rumors;void events;
 return {kind:"menu",style,menu:{...menu,tavern:{...menu.tavern,items:menu.tavern.items.filter(i=>allowed.includes(i.category)&&(i.category!=="formula"||staffJobFor(person)==="server"||staffJobFor(person)==="innkeeper"))}}};
}
let menuQueue=Promise.resolve();
export function listenForTavernDialogue(room:string,valid:()=>boolean){
 let alive=true,epoch=0,roleRevision=0,clickRevision=0;
 const current=()=>alive&&valid(),rates=new Map<string,number>(),inFlight=new Set<string>();
 const close=()=>void OBR.modal.close(DIALOGUE_MODAL).catch(()=>undefined);
 const offScene=subscribeSceneReady(()=>{epoch++;close();});
 const offPlayer=subscribePlayerChange(p=>{if(lastRole!==undefined&&p.role!==lastRole){epoch++;close();}lastRole=p.role;});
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
     const url=new URL(import.meta.env.BASE_URL,window.location.origin);url.searchParams.set("view","tavern-dialogue");url.searchParams.set("v","0.5.10");url.searchParams.set("item",fresh.id);
     await OBR.modal.close(DIALOGUE_MODAL).catch(()=>undefined);
     if(!clickValid())return;
     await OBR.modal.open({id:DIALOGUE_MODAL,url:url.href,fullScreen:true,hideBackdrop:true,hidePaper:true});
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
    let answer:Answer;try{answer=await resolveDialogue(request,self,true,guard);}catch{answer=unavailable();}
    if(!guard()||await OBR.player.getRole()!=="GM"||!guard())return;
    const reply:DialogueReply={...request,type:"reply",host:self,target:sender,answer};
    let clean=parseDialogueMessage(reply,room);
    if(!clean)clean=parseDialogueMessage({...reply,answer:unavailable()},room);
    if(clean&&guard())await OBR.broadcast.sendMessage(DIALOGUE_CHANNEL,clean,{destination:"REMOTE"});
   }catch(error){if(guard())console.warn("[Tavern dialogue]",error);}
   finally{inFlight.delete(sender);}
  })();
 });
 return()=>{alive=false;epoch++;roleRevision++;off();offScene();offPlayer();close();menuQueue=menuQueue.catch(()=>undefined).then(()=>OBR.contextMenu.remove(DIALOGUE_CONTEXT).catch(()=>undefined));};
}
