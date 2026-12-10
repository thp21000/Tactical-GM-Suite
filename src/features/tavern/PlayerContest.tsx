import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {Dices,RefreshCw} from "lucide-react";
import {useI18n} from "../../i18n";
import {requestContest,requestRoll} from "./tavernGameLive";
import {useContestLive} from "./useContestLive";
import {GameScores} from "./TavernGameScores";
export function PlayerContest({roomId}:{roomId:string}){
 const {t}=useI18n(),tr=(k:string)=>t("tavern."+k),{snapshot}=useContestLive(roomId,"player");
 const [connection,setConnection]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(false),[sent,setSent]=useState(false);
 const lock=useRef(false);
 useEffect(()=>{let active=true;void OBR.player.getConnectionId().then(id=>{if(active)setConnection(id);}).catch(()=>undefined);return()=>{active=false;};},[roomId]);
 const game=snapshot?.contest;
 useEffect(()=>{setSent(false);},[snapshot?.session,game?.revision]);
 const action=async(fn:()=>Promise<void>,roll=false)=>{if(lock.current)return;lock.current=true;setBusy(true);setError(false);try{await fn();if(roll)setSent(true);}catch{setError(true);}finally{lock.current=false;setBusy(false);}};
 return <section className="core-ws-surface"><h2><Dices size={16}/> {tr("games")}</h2><button type="button" disabled={busy} onClick={()=>void action(()=>requestContest(roomId))}><RefreshCw size={14}/>{tr("gameRefresh")}</button>
 {error?<p role="alert" className="core-ws-error">{tr("gameError")}</p>:null}{sent?<p role="status">{tr("gameSent")}</p>:null}
 {game&&snapshot?<><GameScores game={game} style={snapshot.style}/>{game.status==="active"?game.players.filter(p=>connection&&p.controller===connection&&p.rolls.length<game.round).map(p=><button type="button" key={p.id} disabled={busy} onClick={()=>void action(()=>requestRoll(snapshot,p.id),true)}><Dices size={14}/>{tr("gameRoll")} — {p.name}</button>):null}</>:<p>{tr("gameWait")}</p>}</section>;
}
