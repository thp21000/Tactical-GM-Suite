import type {CartAvailability} from "./tavernCartAvailability.ts";
import type {OrderLine} from "./tavernTransport.ts";
import {voices,type DialogueVoice} from "./tavernDialogueSpeech.ts";
import {MAX_LOGICAL_BYTES} from "./tavernFrames.ts";
import {tavernThemes,type TavernTheme} from "./tavernMediaModel.ts";
import {standings,type Tavern} from "./tavernModel.ts";
import {staffJobFor,staffCan,staffJobs,menuCategories,type StaffJob} from "./tavernStaff.ts";
import type {TavernLifeEntry,TavernPerson} from "./tavernLifeModel.ts";
import {parseTavernMessage,type PublicMenu} from "./tavernTransport.ts";
export const TAVERN_NPC_KEY="fr.quentin.tactical-gm-suite/tavern-npc";
export const DIALOGUE_CHANNEL="fr.quentin.tactical-gm-suite/tavern/dialogue-v1";
export const DIALOGUE_MODAL="fr.quentin.tactical-gm-suite/tavern/dialogue-modal";
export const DIALOGUE_CONTEXT="fr.quentin.tactical-gm-suite/tavern/dialogue-context";
export const DIALOGUE_TIMEOUT=8000;
export const tavernActiveKey=(room:string)=>"fr.quentin.tactical-gm-suite/tavern-active/"+room;
export const topics=["intro","rumors","quests","rumor","quest","menu","drinks","meals","lodging","music","tip","conversation","availability"] as const;
export type Topic=typeof topics[number];
export type Question={topic:Topic;choice?:string;session?:string;lines?:OrderLine[]};
export type Choice={id:string;title:string};
export type DialogueStyle={theme:TavernTheme;standing:Tavern["standing"]};
export type Answer=(
 |{kind:"intro";voice?:DialogueVoice;name:string;profession:string;description:string;staff:boolean;rumors:boolean;quests:boolean;staffJob?:StaffJob;conversations?:Choice[]}
 |{kind:"choices";items:Choice[]}
 |{kind:"story";title:string;text:string;reward?:string;status?:"open"|"active"}
 |{kind:"menu";menu:PublicMenu;conversation?:true}
 |{kind:"conversation";text:string}
 |{kind:"performance";action:"music"|"tip"}
 |{kind:"availability";availability:CartAvailability}
 |{kind:"unavailable"})&{style?:DialogueStyle};
type Base={v:1;room:string;request:string;item:string;at:number;question:Question};
export type DialogueRequest=Base&{type:"ask";host?:string};
export type DialogueReply=Base&{type:"reply";host:string;target:string;answer:Answer};
export type DialogueMessage=DialogueRequest|DialogueReply;
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const text=(x:unknown,max:number,required=false):x is string=>typeof x==="string"&&x.length<=max&&(!required||!!x.trim());
const id=(x:unknown):x is string=>text(x,128,true)&&/^[A-Za-z0-9_-]+$/.test(x);
export function parseNpcMarker(value:unknown){
 if(typeof value!=="string")return;
 const [tavernId,personId,...rest]=value.split("/");
 if(rest.length||!id(tavernId)||!id(personId)||tavernId.length>80||personId.length>80)return;
 return {tavernId,personId};
}
export function normalizeQuestion(value:unknown):Question|undefined{
 if(!record(value)||!topics.includes(value.topic as Topic))return;
 const topic=value.topic as Topic;
 if(topic==="availability"){
  if(!id(value.choice)||!id(value.session)||!Array.isArray(value.lines)||value.lines.length<1||value.lines.length>20)return;
  const lines:OrderLine[]=[],seen=new Set<string>();
  for(const l of value.lines){if(!record(l)||!id(l.id)||seen.has(l.id)||typeof l.quantity!=="number"||!Number.isInteger(l.quantity)||l.quantity<1||l.quantity>99||l.nights!==undefined&&(typeof l.nights!=="number"||!Number.isInteger(l.nights)||l.nights<1||l.nights>365))return;seen.add(l.id);lines.push({id:l.id,quantity:l.quantity,...(l.nights===undefined?{}:{nights:l.nights})});}
  if(!seen.has(value.choice))return;
  return {topic,choice:value.choice,session:value.session,lines};
 }
 if(value.session!==undefined||value.lines!==undefined)return;
 if(topic==="rumor"||topic==="quest"||topic==="conversation")return id(value.choice)?{topic,choice:value.choice}:undefined;
 return value.choice===undefined?{topic}:undefined;
}
const visibleRumors=(entry:TavernLifeEntry,p:TavernPerson)=>entry.rumors.filter(r=>r.personId===p.id&&r.dialogue!==false);
const visibleQuests=(p:TavernPerson)=>(p.quests??[]).filter(q=>q.dialogue!==false&&(q.status==="open"||q.status==="active"));
// Only explicitly player-facing fields are projected. Never spread a private record.
export function dialogueAnswer(entry:TavernLifeEntry,p:TavernPerson,q:Question):Exclude<Answer,{kind:"menu"}>|undefined{
 if(!p.present)return {kind:"unavailable"};
 const rumors=staffCan(p,"rumors")?visibleRumors(entry,p):[],quests=staffCan(p,"quests")?visibleQuests(p):[],job=staffJobFor(p);
 if((q.topic==="rumors"||q.topic==="rumor")&&!staffCan(p,"rumors")||(q.topic==="quests"||q.topic==="quest")&&!staffCan(p,"quests"))return {kind:"unavailable"};
 switch(q.topic){
  case "availability":return undefined;
  case "intro":return {kind:"intro",name:p.name,profession:p.profession,description:p.description,staff:p.role==="staff",rumors:job?staffCan(p,"rumors"):rumors.length>0,quests:job?staffCan(p,"quests"):quests.length>0,...(job?{staffJob:job}:{}),...(p.conversations?.some(c=>c.enabled)?{conversations:p.conversations.filter(c=>c.enabled).map(c=>({id:c.id,title:c.question}))}:{})};
  case "conversation":{const c=p.conversations?.find(c=>c.enabled&&c.id===q.choice);return c?{kind:"conversation",text:c.answer}:{kind:"unavailable"};}
  case "rumors":return {kind:"choices",items:rumors.map(r=>({id:r.id,title:r.title}))};
  case "quests":return {kind:"choices",items:quests.map(r=>({id:r.id,title:r.title}))};
  case "rumor":{const r=rumors.find(r=>r.id===q.choice);return r?{kind:"story",title:r.title,text:r.text}:{kind:"unavailable"};}
  case "quest":{const r=quests.find(r=>r.id===q.choice);return r?{kind:"story",title:r.title,text:r.objective,reward:r.reward,status:r.status as "open"|"active"}:{kind:"unavailable"};}
  case "menu":case "drinks":case "meals":case "lodging":return staffCan(p,q.topic)?undefined:{kind:"unavailable"};
  case "music":case "tip":return staffCan(p,q.topic)?{kind:"performance",action:q.topic}:{kind:"unavailable"};
 }
}
function normalizeAnswer(value:unknown,question:Question,room:string,host:string,now:number):Answer|undefined{
 if(!record(value))return;
 if(value.kind==="unavailable")return {kind:"unavailable"};
 if(question.topic==="availability"&&value.kind==="availability"&&record(value.availability)){
  const a=value.availability;if(typeof a.maximum!=="number"||!Number.isInteger(a.maximum)||a.maximum<0||a.maximum>99||typeof a.valid!=="boolean"||typeof a.othersValid!=="boolean"||typeof a.calendarMissing!=="boolean")return;
  return {kind:"availability",availability:{maximum:a.maximum,valid:a.valid,othersValid:a.othersValid,calendarMissing:a.calendarMissing}};
 }
 if(question.topic==="intro"&&value.kind==="intro"&&text(value.name,100,true)&&text(value.profession,100)&&text(value.description,500)&&typeof value.staff==="boolean"&&typeof value.rumors==="boolean"&&typeof value.quests==="boolean"){
  if(value.staffJob!==undefined&&(!value.staff||!staffJobs.includes(value.staffJob as StaffJob)))return;
  const conversations:Choice[]=[];if(value.conversations!==undefined){if(!Array.isArray(value.conversations)||value.conversations.length>8)return;const seen=new Set<string>();for(const c of value.conversations){if(!record(c)||!id(c.id)||seen.has(c.id)||!text(c.title,120,true))return;seen.add(c.id);conversations.push({id:c.id,title:c.title});}}
  if(value.voice!==undefined&&!voices.includes(value.voice as DialogueVoice))return;
  return {kind:"intro",...(value.voice===undefined?{}:{voice:value.voice as DialogueVoice}),...(conversations.length?{conversations}:{}),name:value.name,profession:value.profession,description:value.description,staff:value.staff,rumors:value.rumors,quests:value.quests,...(value.staffJob===undefined?{}:{staffJob:value.staffJob as StaffJob})};
 }
 if((question.topic==="rumors"||question.topic==="quests")&&value.kind==="choices"&&Array.isArray(value.items)&&value.items.length<=(question.topic==="quests"?10:40)){
  const items:Choice[]=[],seen=new Set<string>();
  for(const item of value.items){if(!record(item)||!id(item.id)||!text(item.title,120,true)||seen.has(item.id))return;seen.add(item.id);items.push({id:item.id,title:item.title});}
  return {kind:"choices",items};
 }
 if((question.topic==="rumor"||question.topic==="quest")&&value.kind==="story"&&text(value.title,120,true)&&text(value.text,question.topic==="quest"?1000:600,true)){
  if(question.topic==="rumor")return {kind:"story",title:value.title,text:value.text};
  if(text(value.reward,300)&&(value.status==="open"||value.status==="active"))return {kind:"story",title:value.title,text:value.text,reward:value.reward,status:value.status};
 }
 if((question.topic==="music"||question.topic==="tip")&&value.kind==="performance"&&value.action===question.topic)return {kind:"performance",action:question.topic};
 if(question.topic==="conversation"&&value.kind==="conversation"&&text(value.text,600,true))return {kind:"conversation",text:value.text};
 const allowed=menuCategories(question.topic);
 if(allowed&&value.kind==="menu"){
  const m=parseTavernMessage(value.menu,room,now,MAX_LOGICAL_BYTES);
  if(m?.type==="menu"&&m.host===host){const {rumors,events,...menu}=m;void rumors;void events;return {kind:"menu",...(value.conversation===true?{conversation:true as const}:{}),menu:{...menu,tavern:{...menu.tavern,items:value.conversation===true?menu.tavern.items:menu.tavern.items.filter(i=>allowed.includes(i.category))}}};}
 }
}
export function parseDialogueMessage(raw:unknown,room:string,now=Date.now(),maxBytes=16000):DialogueMessage|undefined{
 try{
  if(!record(raw)||raw.v!==1||raw.room!==room||!id(raw.request)||!text(raw.item,128,true)||typeof raw.at!=="number"||!Number.isSafeInteger(raw.at)||Math.abs(now-raw.at)>15000||new TextEncoder().encode(JSON.stringify(raw)).byteLength>maxBytes)return;
  const question=normalizeQuestion(raw.question);if(!question)return;
  const base={v:1 as const,room,request:raw.request,item:raw.item,at:raw.at,question};
  if(raw.type==="ask"&&(raw.host===undefined||text(raw.host,128,true)))return {...base,type:"ask",...(raw.host===undefined?{}:{host:raw.host})};
  if(raw.type==="reply"&&text(raw.host,128,true)&&text(raw.target,128,true)){
   const answer=normalizeAnswer(raw.answer,question,room,raw.host,now);if(answer){const style=record(raw.answer)?raw.answer.style:undefined;if(style!==undefined){if(!record(style)||!tavernThemes.includes(style.theme as TavernTheme)||!standings.includes(style.standing as Tavern["standing"]))return;answer.style={theme:style.theme as TavernTheme,standing:style.standing as Tavern["standing"]};}return {...base,type:"reply",host:raw.host,target:raw.target,answer};}
  }
 }catch{return;}
}
export function matchesDialogueReply(request:DialogueRequest,reply:DialogueReply,sender:string,self:string){
 return reply.room===request.room&&reply.request===request.request&&reply.item===request.item&&reply.at===request.at&&reply.target===self&&reply.host===sender&&(!request.host||request.host===sender)&&JSON.stringify(normalizeQuestion(reply.question))===JSON.stringify(normalizeQuestion(request.question));
}

// A conversation has one current answer and contextual choices, not a chat log.
export type DialogueStage={kind:"root";current?:Question}|{kind:"list";topic:"rumor"|"quest";items:Choice[]}|{kind:"detail";topic:"rumor"|"quest"};
export type DialogueOption={key:string;question?:Question;title?:string;action?:"root"|"leave"};
export function dialogueStage(question:Question,answer:Answer):DialogueStage{
 if(answer.kind==="choices")return {kind:"list",topic:question.topic==="rumors"?"rumor":"quest",items:answer.items};
 if(answer.kind==="story")return {kind:"detail",topic:question.topic==="rumor"?"rumor":"quest"};
 return {kind:"root",current:question};
}
export function dialogueOptions(profile:Extract<Answer,{kind:"intro"}>,stage:DialogueStage):DialogueOption[]{
 const leave:DialogueOption={key:"dialogueLeave",action:"leave"};
 const back:DialogueOption={key:"dialogueOtherQuestion",action:"root"};
 if(stage.kind==="list")return [...stage.items.map(c=>({key:stage.topic+"-"+c.id,question:{topic:stage.topic,choice:c.id},title:c.title})),back,leave];
 if(stage.kind==="detail")return [{key:stage.topic==="rumor"?"dialogueMoreRumors":"dialogueMoreQuests",question:{topic:stage.topic==="rumor"?"rumors":"quests"}},back,leave];
 const options:DialogueOption[]=[{key:"dialogueAskIntro",question:{topic:"intro"}},...(profile.rumors?[{key:"dialogueAskRumors",question:{topic:"rumors" as const}}]:[]),...(profile.quests?[{key:"dialogueAskQuests",question:{topic:"quests" as const}}]:[]),...(["drinks","meals","menu","lodging","music","tip"] as const).filter(topic=>profile.staff&&(profile.staffJob?staffCan({role:"staff",profession:profile.profession,staffJob:profile.staffJob},topic):topic==="menu")).map(topic=>({key:({drinks:"dialogueAskDrinks",meals:"dialogueAskMeals",menu:"dialogueAskMenu",lodging:"dialogueAskLodging",music:"dialogueAskMusic",tip:"dialogueAskTip"})[topic],question:{topic}})),...(profile.conversations??[]).map(c=>({key:"conversation-"+c.id,question:{topic:"conversation" as const,choice:c.id},title:c.title})),leave];
 return options.filter(o=>!o.question||!stage.current||o.question.topic!==stage.current.topic||o.question.choice!==stage.current.choice);
}
