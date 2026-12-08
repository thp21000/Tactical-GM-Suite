export const gameKinds=["dice","arm","drink","darts","custom"] as const;
export const gameDice=[4,6,8,10,12,20,100] as const;
export const gameStatuses=["setup","active","finished","cancelled"] as const;
export type GameKind=typeof gameKinds[number];
export type GameDie=typeof gameDice[number];
export type GameStatus=typeof gameStatuses[number];
export type Contestant={id:string;name:string;controller:string;bonus:number;rolls:number[]};
export type Contest={id:string;kind:GameKind;title:string;reward:string;die:GameDie;rounds:number;round:number;status:GameStatus;players:Contestant[];revision:number};
export const MAX_CONTESTS=20,MAX_ROOM_CONTESTS=60,MAX_CONTESTANTS=12,MAX_ROUNDS=10;
const rec=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=="object"||Array.isArray(v))throw Error("invalid");return v as Record<string,unknown>;};
const str=(v:unknown,max:number,required=false)=>{if(typeof v!=="string"||v.length>max||required&&!v.trim())throw Error("invalid");return v.trim();};
const safeId=(v:unknown)=>{const s=str(v,80,true);if(!/^[a-zA-Z0-9_-]+$/.test(s)||["__proto__","constructor","prototype"].includes(s))throw Error("invalid");return s;};
const int=(v:unknown,min:number,max:number)=>{if(typeof v!=="number"||!Number.isSafeInteger(v)||v<min||v>max)throw Error("invalid");return v;};
const choice=<T extends string|number>(v:unknown,values:readonly T[]):T=>{if(!values.includes(v as T))throw Error("invalid");return v as T;};
const array=(v:unknown,max:number):unknown[]=>{if(!Array.isArray(v)||v.length>max)throw Error("invalid");return v;};
const unique=<T extends {id:string}>(v:T[]):T[]=>{if(new Set(v.map(x=>x.id)).size!==v.length)throw Error("invalid");return v;};
export const createContestant=(name:string,id=crypto.randomUUID()):Contestant=>({id,name,controller:"",bonus:0,rolls:[]});
export function createContest(kind:GameKind,title:string,id=crypto.randomUUID()):Contest{return {id,kind,title,reward:"",die:kind==="dice"?6:20,rounds:3,round:0,status:"setup",players:[],revision:0};}
export function normalizeContest(raw:unknown):Contest{
 const g=rec(raw),die=choice(g.die,gameDice),rounds=int(g.rounds,1,MAX_ROUNDS),round=int(g.round,0,rounds),status=choice(g.status,gameStatuses);
 const players=unique(array(g.players,MAX_CONTESTANTS).map(v=>{const p=rec(v);return {id:safeId(p.id),name:str(p.name,100,true),controller:str(p.controller,128),bonus:int(p.bonus,-100,100),rolls:array(p.rolls,MAX_ROUNDS).map(n=>int(n,1,die))};}));
 if(status==="setup"&&(round!==0||players.some(p=>p.rolls.length))||status==="active"&&(round<1||players.length<2||players.some(p=>p.rolls.length<round-1||p.rolls.length>round))||status==="finished"&&(round!==rounds||players.length<2||players.some(p=>p.rolls.length!==rounds))||status==="cancelled"&&players.some(p=>p.rolls.length>round))throw Error("invalid");
 return {id:safeId(g.id),kind:choice(g.kind,gameKinds),title:str(g.title,120,true),reward:str(g.reward,300),die,rounds,round,status,players,revision:int(g.revision,0,1000000000)};
}
export function normalizeContests(raw:unknown):Contest[]{return unique(array(raw,MAX_CONTESTS).map(normalizeContest));}
export const publicContest=(g:Contest):Contest=>normalizeContest(g);
const touch=(g:Contest,patch:Partial<Contest>)=>normalizeContest({...g,...patch,revision:g.revision+1});
export function startContest(g:Contest){if(g.status!=="setup"||g.players.length<2)throw Error("state");return touch(g,{status:"active",round:1});}
export function recordRoll(g:Contest,id:string,raw:number){const p=g.players.find(x=>x.id===id);if(g.status!=="active"||!p||p.rolls.length!==g.round-1)throw Error("state");const value=int(raw,1,g.die);return touch(g,{players:g.players.map(x=>x.id===id?{...x,rolls:[...x.rolls,value]}:x)});}
export const rollDie=(die:GameDie,rng=Math.random)=>Math.min(die,Math.max(1,Math.floor(rng()*die)+1));
export function applyPlayerRoll(g:Contest,sender:string,id:string,round:number,rng=Math.random){
 if(!sender||round!==g.round||g.players.find(p=>p.id===id)?.controller!==sender)throw Error("scope");return recordRoll(g,id,rollDie(g.die,rng));
}
export function advanceContest(g:Contest){if(g.status!=="active"||!g.players.every(p=>p.rolls.length===g.round))throw Error("state");return g.round===g.rounds?touch(g,{status:"finished"}):touch(g,{round:g.round+1});}
export function cancelContest(g:Contest){if(g.status!=="active"&&g.status!=="setup")throw Error("state");return touch(g,{status:"cancelled"});}
export function contestRanking(g:Contest){const sorted=g.players.map(p=>({player:p,score:p.rolls.reduce((sum,n)=>sum+n+p.bonus,0)})).sort((a,b)=>b.score-a.score);return sorted.map((p,i)=>({...p,rank:i>0&&p.score===sorted[i-1].score?sorted.findIndex(x=>x.score===p.score)+1:i+1}));}
