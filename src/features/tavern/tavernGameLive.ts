import {tavernThemes,type TavernTheme} from "./tavernMediaModel";
import {standings,type Tavern} from "./tavernModel";
import {readTaverns} from "./tavernStorage";
import {withTavernLock} from "./tavernLocalRepository";
import {tavernActiveKey} from "./tavernDialogueModel";
import OBR from "@owlbear-rodeo/sdk";
import {normalizeContest,publicContest,applyPlayerRoll,type Contest} from "./tavernGameModel";
import {readLifeRegister,modifyLife} from "./tavernLifeStorage";
import {assertRole} from "./tavernLiveStorage";
export const GAME_CHANNEL="fr.quentin.tactical-gm-suite/tavern/contest-v1";
export const GAME_EVENT="tgm-tavern-contest";
export const gameLiveKey=(room:string)=>"fr.quentin.tactical-gm-suite/tavern-game-live/"+room+"/";
const TTL=7200000;
type Base={v:1;room:string};
type Host=Base&{host:string;session:string;tavernId:string;gameId:string;openedAt:number;expiresAt:number};
export type ContestStyle={theme:TavernTheme;standing:Tavern["standing"]};
export type GameSnapshot=Host&{type:"state";contest:Contest|null;style?:ContestStyle};
type GameRequest=Base&{type:"request"};
type RollRequest=Base&{type:"roll";host:string;session:string;gameId:string;participant:string;round:number};
type Message=GameSnapshot|GameRequest|RollRequest;
const read=(room:string,key:string):unknown=>{try{return JSON.parse(localStorage.getItem(gameLiveKey(room)+key)??"null");}catch{return null;}};
const write=(room:string,key:string,value:unknown)=>{localStorage.setItem(gameLiveKey(room)+key,JSON.stringify(value));window.dispatchEvent(new Event(GAME_EVENT));};
const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const text=(v:unknown):v is string=>typeof v==="string"&&v.length>0&&v.length<=128;
const id=(v:unknown):v is string=>text(v)&&/^[A-Za-z0-9_-]+$/.test(v);
function hostData(v:unknown,room:string,now=Date.now()):Host|undefined{
 if(!rec(v)||v.v!==1||v.room!==room||!text(v.host)||!id(v.session)||!id(v.tavernId)||!id(v.gameId)||typeof v.openedAt!=="number"||!Number.isSafeInteger(v.openedAt)||v.openedAt>now+10000||typeof v.expiresAt!=="number"||v.expiresAt!==v.openedAt+TTL||v.expiresAt<=now)return;
 return {v:1,room,host:v.host,session:v.session,tavernId:v.tavernId,gameId:v.gameId,openedAt:v.openedAt,expiresAt:v.expiresAt};
}
export function parseGameMessage(v:unknown,room:string,now=Date.now()):Message|undefined{
 try{
  if(!rec(v)||v.v!==1||v.room!==room||new TextEncoder().encode(JSON.stringify(v)).byteLength>12000)return;
  if(v.type==="request")return {v:1,room,type:"request"};
  if(v.type==="state"){
   const h=hostData(v,room,now);if(!h)return;
   const contest=v.contest===null?null:normalizeContest(v.contest);if(contest&&contest.id!==h.gameId)return;
   let style:ContestStyle|undefined;if(v.style!==undefined){if(!rec(v.style)||!tavernThemes.includes(v.style.theme as TavernTheme)||!standings.includes(v.style.standing as Tavern["standing"]))return;style={theme:v.style.theme as TavernTheme,standing:v.style.standing as Tavern["standing"]};}
   return {...h,type:"state",contest,...(style?{style}:{})};
  }
  if(v.type==="roll"&&text(v.host)&&id(v.session)&&id(v.gameId)&&id(v.participant)&&typeof v.round==="number"&&Number.isInteger(v.round)&&v.round>=1&&v.round<=10)return {v:1,room,type:"roll",host:v.host,session:v.session,gameId:v.gameId,participant:v.participant,round:v.round};
 }catch{return;}
}
export const readGameHost=(room:string)=>hostData(read(room,"host"),room);
export const readGameSnapshot=(room:string):GameSnapshot|null=>{const p=parseGameMessage(read(room,"player"),room);return p?.type==="state"?p:null;};
export function newerGameSnapshot(previous:GameSnapshot|null,next:GameSnapshot):boolean{
 if(!previous)return true;
 if(previous.session===next.session){
  if(previous.host!==next.host||previous.contest===null)return false;
  return next.contest===null||next.contest.revision>=previous.contest.revision;
 }
 return next.openedAt>previous.openedAt||(next.openedAt===previous.openedAt&&next.session>previous.session);
}
function storePlayer(room:string,message:GameSnapshot){if(newerGameSnapshot(readGameSnapshot(room),message))write(room,"player",message);}
async function send(message:Message){
 if(!OBR.isReady||OBR.room.id!==message.room||!parseGameMessage(message,message.room))throw Error("scope");
 await OBR.broadcast.sendMessage(GAME_CHANNEL,message,{destination:"REMOTE"});
}
function snapshot(h:Host):GameSnapshot{
 const contest=readLifeRegister(h.room).establishments.find(e=>e.tavernId===h.tavernId)?.contests?.find(g=>g.id===h.gameId);
 const tavern=readTaverns(h.room).establishments.find(t=>t.id===h.tavernId);
 return {...h,type:"state",contest:contest?publicContest(contest):null,...(tavern?{style:{theme:tavern.appearance?.theme??"rustic",standing:tavern.standing}}:{})};
}
export async function publishContest(room:string,tavernId:string,gameId:string){
 const message=await withTavernLock(room,async()=>{
 await assertRole(room,"GM");const host=await OBR.player.getConnectionId();await assertRole(room,"GM");
 if(localStorage.getItem(tavernActiveKey(room))!==tavernId)throw Error("scope");
 const previous=readGameHost(room),lastOpened=read(room,"lastOpened"),openedAt=Math.max(Date.now(),(previous?.openedAt??0)+1,typeof lastOpened==="number"&&Number.isSafeInteger(lastOpened)&&lastOpened<=Date.now()+10000?lastOpened+1:0);
 const h:Host={v:1,room,host,session:crypto.randomUUID(),tavernId,gameId,openedAt,expiresAt:openedAt+TTL};
 const message=snapshot(h);if(!message.contest)throw Error("scope");
 write(room,"lastOpened",openedAt);write(room,"host",h);return message;
 });
 await send(message);
}
export async function refreshHostedContest(room:string,tavernId:string,gameId:string){
 await assertRole(room,"GM");const connection=await OBR.player.getConnectionId();await assertRole(room,"GM");
 const h=readGameHost(room);if(h?.host===connection&&h.tavernId===tavernId&&h.gameId===gameId&&localStorage.getItem(tavernActiveKey(room))===tavernId)await send(snapshot(h));
}
export async function notifyClosedContest(h:Host){await send({...h,type:"state",contest:null});}
export async function closeContestShare(room:string){
 const h=await withTavernLock(room,async()=>{
 await assertRole(room,"GM");const connection=await OBR.player.getConnectionId();await assertRole(room,"GM");
 const h=readGameHost(room);if(!h||h.host!==connection)throw Error("scope");
 write(room,"host",null);return h;
 });await notifyClosedContest(h);
}
export async function requestContest(room:string){await assertRole(room,"PLAYER");await send({v:1,room,type:"request"});}
export async function requestRoll(s:GameSnapshot,participant:string){
 await assertRole(s.room,"PLAYER");if(!s.contest||s.contest.status!=="active")throw Error("scope");
 await send({v:1,room:s.room,type:"roll",host:s.host,session:s.session,gameId:s.gameId,participant,round:s.contest.round});
}
export function listenForContestMessages(room:string,valid:()=>boolean){
 let alive=true,queue=Promise.resolve(),queued=0;const rates=new Map<string,number>(),current=()=>alive&&valid();
 const off=OBR.broadcast.onMessage(GAME_CHANNEL,event=>{
  if(!current())return;const message=parseGameMessage(event.data,room);if(!message)return;
  const sender=event.connectionId,key=JSON.stringify([sender,message.type]),now=Date.now(),last=rates.get(key);
  if(queued>=32||last!==undefined&&now-last<350)return;rates.set(key,now);if(rates.size>256)rates.delete(rates.keys().next().value!);
  queued++;queue=queue.then(async()=>{
   if(!current())return;
   const [party,role,connection]=await Promise.all([OBR.party.getPlayers(),OBR.player.getRole(),OBR.player.getConnectionId()]);
   if(!current())return;const player=party.find(p=>p.connectionId===sender);if(!player)return;
   if(role==="PLAYER"&&player.role==="GM"&&message.type==="state"&&message.host===sender){storePlayer(room,message);return;}
   if(role!=="GM"||player.role!=="PLAYER")return;
   const h=readGameHost(room);if(!h||h.host!==connection||localStorage.getItem(tavernActiveKey(room))!==h.tavernId)return;
   if(message.type==="request"){await send(snapshot(h));return;}
   if(message.type!=="roll"||message.host!==connection||message.session!==h.session||message.gameId!==h.gameId)return;
   try{
    await modifyLife(room,h.tavernId,true,current,e=>{
     const fresh=readGameHost(room);if(fresh?.session!==h.session||fresh.host!==connection||localStorage.getItem(tavernActiveKey(room))!==h.tavernId)throw Error("scope");
     const g=e.contests?.find(x=>x.id===h.gameId);if(!g)throw Error("scope");
     const next=applyPlayerRoll(g,sender,message.participant,message.round);
     return {...e,contests:(e.contests??[]).map(x=>x.id===g.id?next:x)};
    });
   }catch{/* stale, duplicate or unauthorized roll: resend current state, never reroll */}
   if(current()){const fresh=readGameHost(room);if(fresh?.session===h.session&&fresh.host===connection&&localStorage.getItem(tavernActiveKey(room))===h.tavernId)await send(snapshot(fresh));}
  }).catch(error=>{if(current())console.warn("[Tavern contest]",error);}).finally(()=>{queued--;});
 });
 return()=>{alive=false;off();};
}
