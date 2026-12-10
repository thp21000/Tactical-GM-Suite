import {Trophy} from "lucide-react";
import {useI18n} from "../../i18n";
import type {ContestStyle} from "./tavernGameLive";
import "./tavernImmersion.css";
import {contestRanking,type Contest} from "./tavernGameModel";
export function GameScores({game,style}:{game:Contest;style?:ContestStyle}){
 const {t}=useI18n(),tr=(k:string)=>t("tavern."+k),rank=contestRanking(game),winners=rank.filter(p=>p.rank===1);
 return <section className="tavern-contest-theme" data-tavern-theme={style?.theme??"rustic"} data-tavern-standing={style?.standing??"standard"}><h2><Trophy size={16}/> {game.title}</h2><p>{tr("game.kind."+game.kind)} · d{game.die} · {tr("game.status."+game.status)}</p><p>{t("tavern.gameRound",{round:game.round,total:game.rounds})}</p>
 {game.reward?<p>{tr("gameReward")} : {game.reward}</p>:null}<strong>{tr("gameRank")}</strong>
 {rank.map(({player:p,score,rank:r})=><article className="tavern-life-card" key={p.id}><div className="tavern-game-score"><strong>{r}. {p.name}</strong><strong>{score}</strong></div><small>{tr("gameBonus")} : {p.bonus>=0?"+":""}{p.bonus}</small><div className="tavern-game-rolls">{p.rolls.map((v,i)=><span key={i}>{v}</span>)}</div>{game.status==="active"&&p.rolls.length<game.round?<small>{tr("gameWaiting")}</small>:null}</article>)}
 {game.status==="finished"?<p className="tavern-contest-winner" role="status"><strong>{tr("gameWinner")} : </strong>{winners.map(w=>w.player.name).join(", ")}{winners.length>1?" · "+tr("gameTie"):""}</p>:null}</section>;
}
