import type {CheckCartAvailability} from "./tavernCartAvailability";
import {dialoguePhrase,type SpeechTopic} from "./tavernDialogueSpeech";
import {createFrameReceiver,MAX_LOGICAL_BYTES} from "./tavernFrames";
import {menuCategories} from "./tavernStaff";
import {useEffect,useRef,useState} from "react";
import OBR,{isImage} from "@owlbear-rodeo/sdk";
import {ArrowLeft,X,UserRound,ChevronRight} from "lucide-react";
import {useI18n} from "../../i18n";
import {subscribeToObrReady} from "../../core/obr/obrReady";
import {subscribeSceneReady,subscribeSceneItems,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {formatTavernPrice,type TavernCategory} from "./tavernModel";
import {TavernPreview} from "./TavernPreview";
import {TavernReceipt} from "./TavernReceipt";
import {PlayerTavern,useTavernLive} from "./TavernLive";
import {resolveDialogue,isDialogueToken,submitGmDialogueOrder} from "./tavernDialogueLive";
import {DIALOGUE_CHANNEL,DIALOGUE_MODAL,DIALOGUE_TIMEOUT,TAVERN_NPC_KEY,parseDialogueMessage,matchesDialogueReply,dialogueStage,dialogueOptions,type DialogueStage,type DialogueStyle,type Answer,type Question,type DialogueRequest} from "./tavernDialogueModel";
import {commercialSignature,checkoutReceipt,orderKey,terminalOrder,type TavernOrder,type PublicMenu,type OrderLine} from "./tavernTransport";
import "../../shared/styles/coreWorkspace.css";
import "./tavern.css";
import "./tavernImmersion.css";
import "./tavernDialogue.css";
type Profile=Extract<Answer,{kind:"intro"}>;
type Speech={text:string;title?:string};
type Scope={room:string;self:string;role:"GM"|"PLAYER";image:string;marker:unknown};
type Pending={request:DialogueRequest;resolve:(a:Answer)=>void;reject:()=>void;timer:ReturnType<typeof setTimeout>};
export default function TavernDialogue(){
 const {t,language}=useI18n(),tr=(k:string)=>t("tavern."+k);
 const [ready,setReady]=useState(OBR.isReady),[scope,setScope]=useState<Scope|null>(null),[profile,setProfile]=useState<Profile|null>(null),[style,setStyle]=useState<DialogueStyle>({theme:"rustic",standing:"standard"}),[speech,setSpeech]=useState<Speech|null>(null),[stage,setStage]=useState<DialogueStage>({kind:"root"}),[menu,setMenu]=useState<PublicMenu|null>(null),[category,setCategory]=useState<TavernCategory>("meal"),[allowedCategories,setAllowedCategories]=useState<readonly TavernCategory[]>(["meal","drink"]),[busy,setBusy]=useState(true),[error,setError]=useState(false);
 const [cart,setCart]=useState<Record<string,number>>({}),[nights,setNights]=useState<Record<string,number>>({}),[gmPending,setGmPending]=useState<TavernOrder|null>(null),[orderBusy,setOrderBusy]=useState(false),[orderStatus,setOrderStatus]=useState(""),[cartWarning,setCartWarning]=useState(false);
 const phraseHistory=useRef<Partial<Record<SpeechTopic,number>>>({});
 const say=(topic:SpeechTopic,p=profile)=>{const phrase=dialoguePhrase(topic,language,phraseHistory.current[topic],p?{name:p.name,profession:p.staffJob?tr("job."+p.staffJob):p.profession,voice:p.voice}:{});phraseHistory.current[topic]=phrase.index;return phrase.text;};
 const lastCatalog=useRef<string|null>(null),orderLock=useRef(false);
 const params=new URLSearchParams(window.location.search),itemId=params.get("item")??"",isPopover=params.get("presentation")==="popover";
 const host=useRef(""),pending=useRef<Pending|null>(null),epoch=useRef(0),locked=useRef(false),scroll=useRef<HTMLDivElement>(null),last=useRef<Question>({topic:"intro"}),lastSent=useRef(0);
 const cancelPending=()=>{const p=pending.current;if(p){pending.current=null;clearTimeout(p.timer);p.reject();}};
 const close=()=>{epoch.current++;cancelPending();setCart({});setNights({});void (isPopover?OBR.popover.close(DIALOGUE_MODAL):OBR.modal.close(DIALOGUE_MODAL)).catch(()=>undefined);};
 useEffect(()=>subscribeToObrReady(()=>setReady(true)),[]);
 useEffect(()=>{
  if(!ready||!itemId){if(!OBR.isAvailable||!itemId){setBusy(false);setError(true);}return;}
  const frames=createFrameReceiver();let alive=true;const generation=++epoch.current,room=OBR.room.id,guard=()=>alive&&generation===epoch.current&&OBR.isReady&&OBR.room.id===room;
  let marker:unknown,initialRole:string|undefined;const awaitedSelf={current:""};
  const invalidate=()=>{if(!alive)return;epoch.current++;cancelPending();close();};
  const offScene=subscribeSceneReady(invalidate),offItems=subscribeSceneItems(items=>{
   if(marker===undefined)return;const item=items.find(i=>i.id===itemId);
   if(!item||!isDialogueToken(item)||item.metadata[TAVERN_NPC_KEY]!==marker||initialRole==="PLAYER"&&!item.visible)invalidate();
  }),offRole=subscribePlayerChange(p=>{if(initialRole&&p.role!==initialRole)invalidate();});
  const off=OBR.broadcast.onMessage(DIALOGUE_CHANNEL,event=>{
   const p=pending.current;if(!p||!guard())return;
   const self=awaitedSelf.current;if(!self)return;
   const raw=frames.receive(event.data,room,event.connectionId,{target:self,request:p.request.request});const reply=parseDialogueMessage(raw,room,Date.now(),MAX_LOGICAL_BYTES);if(reply?.type!=="reply"||reply.request!==p.request.request)return;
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
    marker=item.metadata[TAVERN_NPC_KEY];initialRole=role;awaitedSelf.current=self;setScope({room,self,role,image:isImage(item)?item.image.url:"",marker});
   }catch{if(guard()){setError(true);setBusy(false);}}
  })();
  return()=>{alive=false;frames.clear();epoch.current++;cancelPending();off();offScene();offItems();offRole();};
 },[ready,itemId]);
 const requestAnswer=async(q:Question,valid:()=>boolean):Promise<Answer>=>{
  if(!scope)throw Error("scope");
   if(scope.role==="PLAYER"){const delay=350-(Date.now()-lastSent.current);if(delay>0)await new Promise<void>(resolve=>setTimeout(resolve,delay));if(!valid())throw Error("scope");}
   const [item]=await OBR.scene.items.getItems([itemId]);if(!valid()||!item||!isDialogueToken(item)||item.metadata[TAVERN_NPC_KEY]!==scope.marker||scope.role==="PLAYER"&&!item.visible)throw Error("scope");
   const request:DialogueRequest={v:1,type:"ask",room:scope.room,request:crypto.randomUUID(),item:itemId,at:Date.now(),question:q,...(host.current?{host:host.current}:{})};
   return scope.role==="GM"?await resolveDialogue(request,scope.self,false,valid):await new Promise<Answer>((resolve,reject)=>{
    const fail=()=>reject(Error("timeout"));const timer=setTimeout(()=>{if(pending.current?.request.request===request.request){pending.current=null;fail();}},DIALOGUE_TIMEOUT);
    pending.current={request,resolve,reject:fail,timer};
    lastSent.current=Date.now();void OBR.broadcast.sendMessage(DIALOGUE_CHANNEL,request,{destination:"REMOTE"}).catch(()=>{if(pending.current?.request.request===request.request)cancelPending();});
   });
 };
 const checkAvailability:CheckCartAvailability=async(itemId,lines)=>{
  if(!scope||!menu||locked.current)throw Error("scope");locked.current=true;setBusy(true);
  const generation=epoch.current,valid=()=>generation===epoch.current&&OBR.isReady&&OBR.room.id===scope.room;
  try{const response=await requestAnswer({topic:"availability",choice:itemId,session:menu.session,lines},valid);if(!valid()||response.kind!=="availability")throw Error("scope");return response.availability;}
  finally{if(valid()){locked.current=false;setBusy(false);}}
 };
 const ask=async(q:Question)=>{
  if(!scope||locked.current)return;locked.current=true;setBusy(true);setError(false);last.current=q;if(q.topic==="intro"&&!profile)host.current="";
  const generation=epoch.current,valid=()=>generation===epoch.current&&OBR.isReady&&OBR.room.id===scope.room;
  try{
   const response=await requestAnswer(q,valid);
   if(!valid())return;
   if(response.style)setStyle(response.style);
   if(response.kind==="unavailable"){if(q.topic==="intro"&&!profile){setError(true);return;}setSpeech({text:say("unknown")});setStage({kind:"root"});return;}
   setStage(dialogueStage(q,response));
   if(response.kind==="intro"){
    setProfile(response);setSpeech({text:say("intro",response)});
   }else if(response.kind==="choices"){
    const rumor=q.topic==="rumors";setSpeech({text:say(response.items.length?(rumor?"rumors":"quests"):(rumor?"noRumors":"noQuests"))});
   }else if(response.kind==="story"){
    setSpeech({title:response.title,text:[say(q.topic==="rumor"?"rumor":"quest"),response.text,response.reward?tr("dialogueReward")+" : "+response.reward:"",response.status?tr("dialogueStatus")+" : "+tr("quest."+response.status):""].filter(Boolean).join("\n")});
   }else if(response.kind==="conversation"){setSpeech({text:response.text});
   }else if(response.kind==="performance"){setSpeech({text:say(response.action)});
   }else if(response.kind==="menu"){const allowed:readonly TavernCategory[]=(menuCategories(q.topic)??["meal","drink"]).filter(cat=>cat!=="formula"||profile?.staffJob==="server"||profile?.staffJob==="innkeeper") as readonly TavernCategory[];const signature=commercialSignature(response.menu.tavern);if(lastCatalog.current&&lastCatalog.current!==signature&&Object.values(cart).some(n=>n>0))setCartWarning(true);lastCatalog.current=signature;setAllowedCategories(allowed);setSpeech({text:say(q.topic==="drinks"||q.topic==="meals"||q.topic==="lodging"?q.topic:"menu")});setMenu(response.menu);setCategory(allowed[0]);}
  }catch{if(valid())setError(true);}
  finally{if(valid()){locked.current=false;setBusy(false);}}
 };
 useEffect(()=>{if(scope){locked.current=false;void ask({topic:"intro"});}},[scope]);
 useEffect(()=>{if(scroll.current)scroll.current.scrollTop=0;},[speech,stage,busy]);
 const root=()=>{setStage({kind:"root"});setSpeech({text:say("root")});setError(false);};
 const options=profile?dialogueOptions(profile,stage):[];
 useEffect(()=>{const onKey=(e:KeyboardEvent)=>{if(e.key==="Escape"&&!e.defaultPrevented){e.preventDefault();if(locked.current||orderLock.current)return;if(menu){setMenu(null);root();}else close();}};window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey);},[menu]);
 const gmOrder=async(lines:OrderLine[])=>{if(!scope||!menu||orderLock.current)return false;orderLock.current=true;setOrderBusy(true);setOrderStatus("");const generation=epoch.current;try{const submitted=await submitGmDialogueOrder(scope.room,itemId,menu,lines,()=>epoch.current===generation&&OBR.isReady&&OBR.room.id===scope.room);setGmPending(submitted);setCart({});setNights({});setOrderStatus("received");return true;}catch{setOrderStatus("sendError");return false;}finally{orderLock.current=false;setOrderBusy(false);}};
 const toolbar=<><button type="button" disabled={busy||orderBusy} onClick={()=>{setMenu(null);root();}}><ArrowLeft size={16}/> {tr("dialogueBack")}</button><button type="button" onClick={close} aria-label={tr("dialogueLeave")}><X size={20}/></button></>;
 return <main className={"core-ws tavern-ws tavern-dialogue"+(menu?" tavern-dialogue--menu":"")+(isPopover?" tavern-dialogue--popover":"")} data-tavern-theme={style.theme} data-tavern-standing={style.standing}>
 {gmPending&&scope?.role==="GM"?<section className="tavern-dialogue-menu"><GmReceipt room={scope.room} order={gmPending} close={close} next={()=>{setGmPending(null);setOrderStatus("");}}/></section>:menu&&scope?<section className="tavern-dialogue-menu" aria-label={tr("tab.menu")}><p className="tavern-dialogue-menu-speech">{speech?.text}</p>{scope.role==="GM"?<TavernPreview tavern={menu.tavern} allowedCategories={allowedCategories} category={category} onCategoryChange={setCategory} toolbar={toolbar} price={n=>formatTavernPrice(n,menu.tavern.currency,language)} sharedCart={cart} onCartChange={setCart} sharedNights={nights} onNightsChange={setNights} checkAvailability={checkAvailability} onOrder={gmOrder} busy={orderBusy||busy} status={orderStatus?<p role="status">{tr(orderStatus)}</p>:null}/>:<PlayerTavern key={allowedCategories.join(",")} roomId={scope.room} dialogueMenu={menu} allowedCategories={allowedCategories} menuToolbar={toolbar} sharedCart={cart} onCartChange={setCart} sharedNights={nights} onNightsChange={setNights} checkAvailability={checkAvailability}/>} {cartWarning?<div className="core-ws-surface"><p role="alert">{tr("cartReview")}</p><button type="button" onClick={()=>{setCart({});setNights({});setCartWarning(false);}}>{tr("clear")}</button><button type="button" onClick={()=>setCartWarning(false)}>{tr("cartKeep")}</button></div>:null}</section>:<div className="tavern-dialogue-stack">
 <section className="tavern-dialogue-bubble" aria-label={profile?.name??tr("dialogueTitle")}>
  <header className="tavern-dialogue-header">{scope?.image?<img src={scope.image} alt="" referrerPolicy="no-referrer"/>:<UserRound size={32}/>}<div><strong>{profile?.name??tr("dialogueTitle")}</strong>{profile&&(profile.profession||profile.staffJob)?<small>{profile.staffJob?tr("job."+profile.staffJob):profile.profession}</small>:null}</div><button type="button" onClick={close} aria-label={tr("dialogueLeave")}><X size={17}/></button></header>
  <div className="tavern-dialogue-speech" ref={scroll} aria-live="polite" aria-busy={busy}>
   {error?<p role="alert">{tr("dialogueUnavailable")}</p>:busy?<p role="status">{tr("dialogueLoading")}</p>:<>{speech?.title?<strong>{speech.title}</strong>:null}<p className="tavern-dialogue-spoken">{speech?.text??""}</p></>}
  </div>
  {profile?.description?<details className="tavern-dialogue-observation"><summary>{tr("physicalAppearance")}</summary><p>{profile.description}</p></details>:null}
 </section>
 <section className="tavern-dialogue-questions" aria-label={tr("dialogueChoices")}>
  {error&&scope?<button type="button" disabled={busy} onClick={()=>void ask(last.current)}><ChevronRight size={15}/>{tr("dialogueRetry")}</button>:null}
  {options.map(o=><button type="button" key={o.key} disabled={busy&&o.action!=="leave"} className={o.action==="leave"?"tavern-dialogue-leave":""} onClick={()=>{if(o.action==="leave")close();else if(o.action==="root")root();else if(o.question)void ask(o.question);}}><ChevronRight size={15}/><span>{o.title??tr(o.key)}</span></button>)}
  {!profile?<button type="button" className="tavern-dialogue-leave" onClick={close}><ChevronRight size={15}/>{tr("dialogueLeave")}</button>:null}
 </section>
 </div>}
 </main>;
}

function GmReceipt({room,order,close,next}:{room:string;order:TavernOrder;close:()=>void;next:()=>void}){
 const {t}=useI18n(),tr=(k:string)=>t("tavern."+k),{orders}=useTavernLive(room,"gm");
 const current=orders.find(o=>orderKey(o)===orderKey(order))??order;
 return <TavernReceipt receipt={checkoutReceipt(current)} status={current.status} toolbar={<button type="button" onClick={close} aria-label={tr("dialogueLeave")}><X size={20}/></button>} actions={terminalOrder(current.status)?<button type="button" onClick={next}>{tr("newOrder")}</button>:null}/>;
}
