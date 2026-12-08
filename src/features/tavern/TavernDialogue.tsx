import {useEffect,useRef,useState} from "react";
import OBR,{isImage} from "@owlbear-rodeo/sdk";
import {MessageCircle,BookOpen,ScrollText,ArrowLeft,X,UserRound} from "lucide-react";
import {useI18n} from "../../i18n";
import {subscribeToObrReady} from "../../core/obr/obrReady";
import {subscribeSceneReady,subscribeSceneItems,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {SectionTabs} from "../../shared/components/SectionTabs";
import {categories,formatTavernPrice,type TavernCategory} from "./tavernModel";
import {TavernPreview} from "./TavernPreview";
import {PlayerTavern} from "./TavernLive";
import {resolveDialogue,isDialogueToken} from "./tavernDialogueLive";
import {DIALOGUE_CHANNEL,DIALOGUE_MODAL,DIALOGUE_TIMEOUT,TAVERN_NPC_KEY,parseDialogueMessage,matchesDialogueReply,type Answer,type Question,type DialogueRequest,type Choice} from "./tavernDialogueModel";
import type {PublicMenu} from "./tavernTransport";
import "../../shared/styles/coreWorkspace.css";
import "./tavern.css";
import "./tavernImmersion.css";
import "./tavernDialogue.css";
type Profile=Extract<Answer,{kind:"intro"}>;
type Turn={speaker:"npc"|"player";text:string;title?:string};
type Scope={room:string;self:string;role:"GM"|"PLAYER";image:string;marker:unknown};
type Pending={request:DialogueRequest;resolve:(a:Answer)=>void;reject:()=>void;timer:ReturnType<typeof setTimeout>};
export default function TavernDialogue(){
 const {t,language}=useI18n(),tr=(k:string)=>t("tavern."+k);
 const [ready,setReady]=useState(OBR.isReady),[scope,setScope]=useState<Scope|null>(null),[profile,setProfile]=useState<Profile|null>(null),[turns,setTurns]=useState<Turn[]>([]),[choices,setChoices]=useState<{topic:"rumor"|"quest";items:Choice[]}|null>(null),[menu,setMenu]=useState<PublicMenu|null>(null),[category,setCategory]=useState<TavernCategory>("meal"),[busy,setBusy]=useState(true),[error,setError]=useState(false);
 const itemId=new URLSearchParams(window.location.search).get("item")??"";
 const host=useRef(""),pending=useRef<Pending|null>(null),epoch=useRef(0),locked=useRef(false),scroll=useRef<HTMLDivElement>(null),last=useRef<{q:Question;label?:string}>({q:{topic:"intro"}});
 const cancelPending=()=>{const p=pending.current;if(p){pending.current=null;clearTimeout(p.timer);p.reject();}};
 const close=()=>void OBR.modal.close(DIALOGUE_MODAL).catch(()=>undefined);
 useEffect(()=>subscribeToObrReady(()=>setReady(true)),[]);
 useEffect(()=>{
  if(!ready||!itemId){if(!OBR.isAvailable||!itemId){setBusy(false);setError(true);}return;}
  let alive=true;const generation=++epoch.current,room=OBR.room.id,guard=()=>alive&&generation===epoch.current&&OBR.isReady&&OBR.room.id===room;
  let marker:unknown,initialRole:string|undefined;
  const invalidate=()=>{if(!alive)return;epoch.current++;cancelPending();close();};
  const offScene=subscribeSceneReady(invalidate),offItems=subscribeSceneItems(items=>{
   if(marker===undefined)return;const item=items.find(i=>i.id===itemId);
   if(!item||!isDialogueToken(item)||item.metadata[TAVERN_NPC_KEY]!==marker||initialRole==="PLAYER"&&!item.visible)invalidate();
  }),offRole=subscribePlayerChange(p=>{if(initialRole&&p.role!==initialRole)invalidate();});
  const off=OBR.broadcast.onMessage(DIALOGUE_CHANNEL,event=>{
   const p=pending.current;if(!p||!guard())return;
   const reply=parseDialogueMessage(event.data,room);if(reply?.type!=="reply"||reply.request!==p.request.request)return;
   void Promise.all([OBR.party.getPlayers(),OBR.player.getConnectionId()]).then(([party,self])=>{
    if(!guard()||pending.current!==p||!party.some(x=>x.connectionId===event.connectionId&&x.role==="GM")||!matchesDialogueReply(p.request,reply,event.connectionId,self))return;
    if(reply.answer.kind==="unavailable"&&!host.current)return; // another active GM may answer
    host.current=event.connectionId;pending.current=null;clearTimeout(p.timer);p.resolve(reply.answer);
   }).catch(()=>undefined);
  });
  void (async()=>{
   try{
    const [role,self,sceneReady]=await Promise.all([OBR.player.getRole(),OBR.player.getConnectionId(),OBR.scene.isReady()]);
    if(!sceneReady||!guard())throw Error("scope");
    const [item]=await OBR.scene.items.getItems([itemId]);
    if(!guard()||!item||!isDialogueToken(item)||role==="PLAYER"&&!item.visible)throw Error("scope");
    marker=item.metadata[TAVERN_NPC_KEY];initialRole=role;setScope({room,self,role,image:isImage(item)?item.image.url:"",marker});
   }catch{if(guard()){setError(true);setBusy(false);}}
  })();
  return()=>{alive=false;epoch.current++;cancelPending();off();offScene();offItems();offRole();};
 },[ready,itemId]);
 const append=(rows:Turn[])=>setTurns(old=>[...old,...rows].slice(-30));
 const ask=async(q:Question,label?:string)=>{
  if(!scope||locked.current)return;locked.current=true;setBusy(true);setError(false);last.current={q,label};if(q.topic==="intro"&&!profile)host.current="";
  const generation=epoch.current,valid=()=>generation===epoch.current&&OBR.isReady&&OBR.room.id===scope.room;
  try{
   const [item]=await OBR.scene.items.getItems([itemId]);if(!valid()||!item||!isDialogueToken(item)||item.metadata[TAVERN_NPC_KEY]!==scope.marker||scope.role==="PLAYER"&&!item.visible)throw Error("scope");
   const request:DialogueRequest={v:1,type:"ask",room:scope.room,request:crypto.randomUUID(),item:itemId,at:Date.now(),question:q,...(host.current?{host:host.current}:{})};
   const response=scope.role==="GM"?await resolveDialogue(request,scope.self,false,valid):await new Promise<Answer>((resolve,reject)=>{
    const fail=()=>reject(Error("timeout"));const timer=setTimeout(()=>{if(pending.current?.request.request===request.request){pending.current=null;fail();}},DIALOGUE_TIMEOUT);
    pending.current={request,resolve,reject:fail,timer};
    void OBR.broadcast.sendMessage(DIALOGUE_CHANNEL,request,{destination:"REMOTE"}).catch(()=>{if(pending.current?.request.request===request.request)cancelPending();});
   });
   if(!valid())return;
   if(response.kind==="unavailable"){if(q.topic==="intro"){setError(true);return;}append([...(label?[{speaker:"player" as const,text:label}]:[]),{speaker:"npc",text:tr("dialogueUnknown")}]);return;}
   const rows:Turn[]=label?[{speaker:"player",text:label}]:[];
   setChoices(null);
   if(response.kind==="intro"){
    setProfile(response);rows.push({speaker:"npc",text:[t("tavern.dialogueHello",{name:response.name}),response.profession?t("tavern.dialogueProfession",{profession:response.profession}):"",response.description].filter(Boolean).join(" ")});
   }else if(response.kind==="choices"){
    const rumor=q.topic==="rumors";rows.push({speaker:"npc",text:tr(response.items.length?(rumor?"dialogueRumors":"dialogueQuests"):(rumor?"dialogueNoRumors":"dialogueNoQuests"))});setChoices({topic:rumor?"rumor":"quest",items:response.items});
   }else if(response.kind==="story"){
    rows.push({speaker:"npc",title:response.title,text:[response.text,response.reward?tr("dialogueReward")+" : "+response.reward:"",response.status?tr("dialogueStatus")+" : "+tr("quest."+response.status):""].filter(Boolean).join("\n")});
   }else if(response.kind==="menu"){rows.push({speaker:"npc",text:tr("dialogueHereMenu")});setMenu(response.menu);setCategory("meal");}
   append(rows);
  }catch{if(valid())setError(true);}
  finally{if(valid()){locked.current=false;setBusy(false);}}
 };
 useEffect(()=>{if(scope){locked.current=false;void ask({topic:"intro"});}},[scope]);
 useEffect(()=>{if(scroll.current)scroll.current.scrollTop=scroll.current.scrollHeight;},[turns,busy]);
 const question=(topic:Question["topic"],key:string)=><button type="button" disabled={busy} onClick={()=>void ask({topic},tr(key))}>{tr(key)}</button>;
 return <main className="core-ws tavern-ws tavern-dialogue">
 <header className="tavern-dialogue-header">{scope?.image?<img src={scope.image} alt="" referrerPolicy="no-referrer"/>:<UserRound size={36}/>}<div><h1>{profile?.name??tr("dialogueTitle")}</h1>{profile?.profession?<p>{profile.profession}</p>:null}</div><button type="button" onClick={close} aria-label={tr("dialogueLeave")}><X size={20}/></button></header>
 {menu&&scope?<div className="tavern-dialogue-menu"><button type="button" onClick={()=>setMenu(null)}><ArrowLeft size={16}/> {tr("dialogueBack")}</button>{scope.role==="GM"?<><p>{tr("dialogueMenuGM")}</p><SectionTabs<TavernCategory> label={tr("tab.menu")} value={category} onChange={setCategory} items={categories.map(id=>({id,label:tr("category."+id)}))}/><TavernPreview tavern={menu.tavern} category={category} price={n=>formatTavernPrice(n,menu.tavern.currency,language)}/></>:<PlayerTavern roomId={scope.room} dialogueMenu={menu}/>}</div>:<>
 <div className="tavern-dialogue-log" ref={scroll} role="log" aria-live="polite">
 {turns.map((row,i)=><div className={"tavern-dialogue-bubble "+row.speaker} key={i}><small>{row.speaker==="npc"?profile?.name??tr("dialogueTitle"):tr("dialogueYou")}</small>{row.title?<strong>{row.title}</strong>:null}<p>{row.text}</p></div>)}
 {busy?<p role="status">{tr("dialogueLoading")}</p>:null}
 {error?<div className="tavern-dialogue-error" role="alert"><p>{tr("dialogueUnavailable")}</p>{scope?<button type="button" disabled={busy} onClick={()=>void ask(last.current.q,last.current.label)}>{tr("dialogueRetry")}</button>:null}</div>:null}
 </div>
 {profile?<section className="tavern-dialogue-questions">
 {choices?.items.length?<div className="tavern-dialogue-choices">{choices.items.map(c=><button type="button" disabled={busy} key={c.id} onClick={()=>void ask({topic:choices.topic,choice:c.id},c.title)}>{choices.topic==="quest"?<ScrollText size={14}/>:<MessageCircle size={14}/>} {c.title}</button>)}</div>:null}
 {question("intro","dialogueAskIntro")}{profile.rumors?question("rumors","dialogueAskRumors"):null}{profile.quests?question("quests","dialogueAskQuests"):null}{profile.staff?<button type="button" disabled={busy} onClick={()=>void ask({topic:"menu"},tr("dialogueAskMenu"))}><BookOpen size={16}/> {tr("dialogueAskMenu")}</button>:null}
 </section>:null}
 <footer className="tavern-dialogue-footer"><small>{tr("dialogueModeHint")}</small><button type="button" onClick={close}>{tr("dialogueLeave")}</button></footer></>}
 </main>;
}
