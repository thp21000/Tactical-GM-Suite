import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {Dices,Plus,Trash2,Trophy,Radio,RefreshCw} from "lucide-react";
import {useI18n} from "../../i18n";
import {ModalDialog} from "../../shared/components/ModalDialog";
import type {TavernLifeEntry} from "./tavernLifeModel";
import {gameKinds,gameDice,createContest,createContestant,startContest,recordRoll,advanceContest,cancelContest,rollDie,contestRanking,MAX_CONTESTS,MAX_ROOM_CONTESTS,MAX_CONTESTANTS,type Contest,type Contestant,type GameKind,type GameDie} from "./tavernGameModel";
import {GAME_EVENT,gameLiveKey,readGameHost,readGameSnapshot,publishContest,refreshHostedContest,closeContestShare,requestContest,requestRoll} from "./tavernGameLive";
function useContestLive(roomId:string){
 const read=()=>({host:readGameHost(roomId),snapshot:readGameSnapshot(roomId)});
 const [state,setState]=useState(read);
 useEffect(()=>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  const refresh=()=>{if(timer!==undefined)clearTimeout(timer);const next=read();setState(next);const expires=[next.host?.expiresAt,next.snapshot?.expiresAt].filter((v):v is number=>typeof v==="number");if(expires.length)timer=setTimeout(refresh,Math.max(1,Math.min(...expires)-Date.now()+10));};
  const storage=(e:StorageEvent)=>{if(e.key===null||e.key.startsWith(gameLiveKey(roomId)))refresh();};
  refresh();window.addEventListener("storage",storage);window.addEventListener(GAME_EVENT,refresh);
  return()=>{if(timer!==undefined)clearTimeout(timer);window.removeEventListener("storage",storage);window.removeEventListener(GAME_EVENT,refresh);};
 },[roomId]);return state;
}
export function TavernGames({roomId,available,tavernId,entry,roomCount,busy,run}:{roomId:string;available:boolean;tavernId:string;entry:TavernLifeEntry;roomCount:number;busy:boolean;run:(change:(entry:TavernLifeEntry)=>TavernLifeEntry)=>Promise<boolean>}){
 const {t}=useI18n(),tr=(k:string)=>t("tavern."+k);
 const [selected,setSelected]=useState(""),[draft,setDraft]=useState<Contest|null>(null),[kind,setKind]=useState<GameKind>("dice"),[error,setError]=useState(false),[network,setNetwork]=useState(false);
 const [party,setParty]=useState<{id:string;name:string}[]>([]),[connection,setConnection]=useState(""),[manual,setManual]=useState<{id:string;round:number;value:string}|null>(null),[confirm,setConfirm]=useState<"cancel"|"delete"|null>(null);
 const lock=useRef(false),{host}=useContestLive(roomId);
 useEffect(()=>{
  let active=true;if(!available)return;
  const refresh=()=>{void Promise.all([OBR.party.getPlayers(),OBR.player.getConnectionId()]).then(([players,id])=>{if(active){setConnection(id);setParty(players.filter(p=>p.role==="PLAYER").map(p=>({id:p.connectionId,name:p.name})));}}).catch(()=>undefined);};
  refresh();const off=OBR.party.onChange(refresh);
  return()=>{active=false;off();};
 },[roomId,available]);
 const games=entry.contests??[],game=games.find(g=>g.id===selected)??games[games.length-1],canAdd=games.length<MAX_CONTESTS&&roomCount<MAX_ROOM_CONTESTS;
 const isShared=!!game&&!!host&&host.host===connection&&host.tavernId===tavernId&&host.gameId===game.id;
 const disabled=busy||network;
 const networkAction=async(fn:()=>Promise<void>)=>{if(lock.current)return;lock.current=true;setNetwork(true);setError(false);try{await fn();}catch{setError(true);}finally{lock.current=false;setNetwork(false);}};
 const update=async(id:string,fn:(g:Contest)=>Contest)=>{
  if(disabled)return false;setError(false);
  const ok=await run(e=>{if(!(e.contests??[]).some(g=>g.id===id))throw Error("scope");return {...e,contests:(e.contests??[]).map(g=>g.id===id?fn(g):g)};});
  if(ok&&available){try{await refreshHostedContest(roomId,tavernId,id);}catch{setError(true);}}
  return ok;
 };
 const save=async()=>{
  if(!draft||disabled)return;const d=draft;
  const ok=await run(e=>{const rows=e.contests??[],old=rows.find(g=>g.id===d.id);if(old&&(old.status!=="setup"||old.revision!==d.revision))throw Error("state");if(!old&&rows.length>=MAX_CONTESTS)throw Error("limit");const next={...d,revision:old?old.revision+1:0};return {...e,contests:old?rows.map(g=>g.id===d.id?next:g):[...rows,next]};});
  if(ok){setSelected(d.id);setDraft(null);if(available)try{await refreshHostedContest(roomId,tavernId,d.id);}catch{setError(true);}}
 };
 const patch=(p:Partial<Contest>)=>setDraft(d=>d?{...d,...p}:d);
 const patchPlayer=(id:string,p:Partial<Contestant>)=>setDraft(d=>d?{...d,players:d.players.map(x=>x.id===id?{...x,...p}:x)}:d);
 const remove=async()=>{if(!game||disabled)return;const id=game.id;if(isShared){try{await closeContestShare(roomId);}catch{setError(true);return;}}const ok=await run(e=>({...e,contests:(e.contests??[]).filter(g=>g.id!==id||g.status==="active")}));if(ok)setConfirm(null);};
 return <>
 <section className="core-ws-surface"><h2><Dices size={16}/> {tr("games")}</h2><p>{tr("gameHelp")}</p><p>{tr("gamePrivate")}</p><p>{tr("gameLimit")}</p>
 <label>{tr("gamePreset")}<select value={kind} onChange={e=>setKind(e.target.value as GameKind)}>{gameKinds.map(k=><option key={k} value={k}>{tr("game.kind."+k)}</option>)}</select></label>
 <button type="button" disabled={disabled||!canAdd} onClick={()=>setDraft(createContest(kind,tr("game.kind."+kind)))}><Plus size={14}/>{tr("gameCreate")}</button>
 {games.length?<label>{tr("gameHistory")}<select value={game?.id??""} onChange={e=>{setSelected(e.target.value);setManual(null);setConfirm(null);}}>{[...games].reverse().map(g=><option key={g.id} value={g.id}>{g.title} · {tr("game.status."+g.status)}</option>)}</select></label>:<p>{tr("gameEmpty")}</p>}
 {error?<p role="alert" className="core-ws-error">{tr("gameError")}</p>:null}</section>
 {game?<section className="core-ws-surface"><GameScores game={game}/>
 {game.status==="setup"?<div className="core-ws-actions"><button type="button" disabled={disabled} onClick={()=>setDraft({...game,players:game.players.map(p=>({...p}))})}>{tr("edit")}</button><button type="button" disabled={disabled||game.players.length<2} onClick={()=>void update(game.id,startContest)}>{tr("gameStart")}</button></div>:null}
 {game.status==="active"?<><p>{tr("gameRollOnce")}</p>{game.players.filter(p=>p.rolls.length<game.round).map(p=><div key={p.id} className="tavern-life-card"><strong>{p.name}</strong><div className="core-ws-actions"><button type="button" disabled={disabled} onClick={()=>void update(game.id,g=>{if(g.round!==game.round)throw Error("state");return recordRoll(g,p.id,rollDie(g.die));})}>{tr("gameRoll")}</button><button type="button" disabled={disabled} onClick={()=>setManual({id:p.id,round:game.round,value:""})}>{tr("gameManual")}</button></div></div>)}
 <button type="button" disabled={disabled||!game.players.every(p=>p.rolls.length===game.round)} onClick={()=>void update(game.id,g=>{if(g.round!==game.round)throw Error("state");return advanceContest(g);})}>{tr(game.round===game.rounds?"gameFinish":"gameNext")}</button></>:null}
 {available?<><div className="core-ws-actions"><button type="button" disabled={disabled} onClick={()=>void networkAction(()=>isShared?refreshHostedContest(roomId,tavernId,game.id):publishContest(roomId,tavernId,game.id))}><Radio size={14}/>{tr(isShared?"gameShared":"gameShare")}</button>{host?.host===connection?<button type="button" disabled={disabled} onClick={()=>void networkAction(()=>closeContestShare(roomId))}>{tr("gameClose")}</button>:null}</div><p>{tr("gameConnection")}</p></>:null}
 <div className="core-ws-actions">{game.status==="active"||game.status==="setup"?<button type="button" disabled={disabled} onClick={()=>setConfirm("cancel")}>{tr("gameCancel")}</button>:<button type="button" disabled={disabled} onClick={()=>setConfirm("delete")}><Trash2 size={14}/>{tr("delete")}</button>}</div>
 </section>:null}
 {draft?<ModalDialog label={tr("gameCreate")} onClose={()=>{if(!disabled)setDraft(null);}}><form onSubmit={e=>{e.preventDefault();void save();}}><div className="tgm-dialog__body tavern-form">
 <label>{tr("gameTitle")}<input required maxLength={120} value={draft.title} onChange={e=>patch({title:e.target.value})}/></label>
 <div className="tavern-fields"><label>{tr("gameDie")}<select value={draft.die} onChange={e=>patch({die:Number(e.target.value) as GameDie})}>{gameDice.map(d=><option key={d} value={d}>d{d}</option>)}</select></label><label>{tr("gameRounds")}<input required type="number" min={1} max={10} step={1} value={Number.isFinite(draft.rounds)?draft.rounds:""} onChange={e=>patch({rounds:e.target.value===""?NaN:Number(e.target.value)})}/></label></div>
 <label>{tr("gameReward")}<textarea rows={2} maxLength={300} value={draft.reward} onChange={e=>patch({reward:e.target.value})}/></label><p>{tr("gameNoMoney")}</p>
 <div className="tavern-game-draft">{draft.players.map(p=><div className="tavern-life-card" key={p.id}><label>{tr("gameParticipant")}<input required maxLength={100} value={p.name} onChange={e=>patchPlayer(p.id,{name:e.target.value})}/></label><label>{tr("gameController")}<select value={p.controller} onChange={e=>patchPlayer(p.id,{controller:e.target.value})}><option value="">{tr("gameGM")}</option>{p.controller&&!party.some(x=>x.id===p.controller)?<option value={p.controller}>{p.controller}</option>:null}{party.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label>{tr("gameBonus")}<input required type="number" min={-100} max={100} step={1} value={Number.isFinite(p.bonus)?p.bonus:""} onChange={e=>patchPlayer(p.id,{bonus:e.target.value===""?NaN:Number(e.target.value)})}/></label><button type="button" onClick={()=>patch({players:draft.players.filter(x=>x.id!==p.id)})}>{tr("delete")}</button></div>)}</div>
 <button type="button" disabled={draft.players.length>=MAX_CONTESTANTS} onClick={()=>patch({players:[...draft.players,createContestant(tr("gameParticipant")+" "+(draft.players.length+1))]})}>{tr("gameAdd")}</button>
 {draft.players.length<2?<p>{tr("gameMin")}</p>:null}
 </div><footer className="tgm-dialog__footer"><button type="button" disabled={disabled} onClick={()=>setDraft(null)}>{tr("cancel")}</button><button type="submit" disabled={disabled||!draft.title.trim()||draft.players.length<2||draft.players.some(p=>!p.name.trim()||!Number.isInteger(p.bonus))}>{tr("save")}</button></footer></form></ModalDialog>:null}
 {manual&&game?<ModalDialog label={tr("gameManual")} onClose={()=>{if(!disabled)setManual(null);}}><form onSubmit={e=>{e.preventDefault();const m=manual;void update(game.id,g=>{if(g.round!==m.round)throw Error("state");return recordRoll(g,m.id,Number(m.value));}).then(ok=>{if(ok)setManual(null);});}}><div className="tgm-dialog__body tavern-form"><label>{tr("gameManual")} (1–{game.die})<input type="number" required min={1} max={game.die} step={1} value={manual.value} onChange={e=>setManual({...manual,value:e.target.value})}/></label></div><footer className="tgm-dialog__footer"><button type="button" disabled={disabled} onClick={()=>setManual(null)}>{tr("cancel")}</button><button type="submit" disabled={disabled||!manual.value}>{tr("gameRecord")}</button></footer></form></ModalDialog>:null}
 {confirm&&game?<ModalDialog label={tr(confirm==="cancel"?"gameCancel":"delete")} onClose={()=>{if(!disabled)setConfirm(null);}}><div className="tgm-dialog__body"><p>{tr(confirm==="cancel"?"gameCancelConfirm":"gameDelete")}</p></div><footer className="tgm-dialog__footer"><button type="button" disabled={disabled} onClick={()=>setConfirm(null)}>{tr("cancel")}</button><button type="button" disabled={disabled} onClick={()=>{if(confirm==="delete")void remove();else void update(game.id,cancelContest).then(ok=>{if(ok)setConfirm(null);});}}>{tr(confirm==="delete"?"delete":"gameCancel")}</button></footer></ModalDialog>:null}
 </>;
}
function GameScores({game}:{game:Contest}){
 const {t}=useI18n(),tr=(k:string)=>t("tavern."+k),rank=contestRanking(game),winners=rank.filter(p=>p.rank===1);
 return <><h2><Trophy size={16}/> {game.title}</h2><p>{tr("game.kind."+game.kind)} · d{game.die} · {tr("game.status."+game.status)}</p><p>{t("tavern.gameRound",{round:game.round,total:game.rounds})}</p>
 {game.reward?<p>{tr("gameReward")} : {game.reward}</p>:null}<strong>{tr("gameRank")}</strong>
 {rank.map(({player:p,score,rank:r})=><article className="tavern-life-card" key={p.id}><div className="tavern-game-score"><strong>{r}. {p.name}</strong><strong>{score}</strong></div><small>{tr("gameBonus")} : {p.bonus>=0?"+":""}{p.bonus}</small><div className="tavern-game-rolls">{p.rolls.map((v,i)=><span key={i}>{v}</span>)}</div>{game.status==="active"&&p.rolls.length<game.round?<small>{tr("gameWaiting")}</small>:null}</article>)}
 {game.status==="finished"?<p><strong>{tr("gameWinner")} : </strong>{winners.map(w=>w.player.name).join(", ")}{winners.length>1?" · "+tr("gameTie"):""}</p>:null}</>;
}
export function PlayerContest({roomId}:{roomId:string}){
 const {t}=useI18n(),tr=(k:string)=>t("tavern."+k),{snapshot}=useContestLive(roomId);
 const [connection,setConnection]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(false),[sent,setSent]=useState(false);
 const lock=useRef(false);
 useEffect(()=>{let active=true;void OBR.player.getConnectionId().then(id=>{if(active)setConnection(id);}).catch(()=>undefined);return()=>{active=false;};},[roomId]);
 const game=snapshot?.contest;
 useEffect(()=>{setSent(false);},[snapshot?.session,game?.revision]);
 const action=async(fn:()=>Promise<void>,roll=false)=>{if(lock.current)return;lock.current=true;setBusy(true);setError(false);try{await fn();if(roll)setSent(true);}catch{setError(true);}finally{lock.current=false;setBusy(false);}};
 return <section className="core-ws-surface"><h2><Dices size={16}/> {tr("games")}</h2><button type="button" disabled={busy} onClick={()=>void action(()=>requestContest(roomId))}><RefreshCw size={14}/>{tr("gameRefresh")}</button>
 {error?<p role="alert" className="core-ws-error">{tr("gameError")}</p>:null}{sent?<p role="status">{tr("gameSent")}</p>:null}
 {game&&snapshot?<><GameScores game={game}/>{game.status==="active"?game.players.filter(p=>connection&&p.controller===connection&&p.rolls.length<game.round).map(p=><button type="button" key={p.id} disabled={busy} onClick={()=>void action(()=>requestRoll(snapshot,p.id),true)}><Dices size={14}/>{tr("gameRoll")} — {p.name}</button>):null}</>:<p>{tr("gameWait")}</p>}</section>;
}
