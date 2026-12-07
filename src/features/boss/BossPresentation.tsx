import {useEffect,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import {observeBossScene,type BossScene} from "./bossScene";
import {bossIntroRemaining,visibleEncounterBosses} from "./bossModel";
import {BossTitle,BossHealthBar} from "./BossVisual";
import {decodeBossVictory,BOSS_VICTORY_DURATION} from "./bossVictory";
import {BossVictoryVisual} from "./BossVictoryVisual";
function LiveBossPresentation(){
 const {t}=useI18n();
 const [scene,setScene]=useState<BossScene>({ready:false,encounter:null,bosses:[]});
 const [clock,setClock]=useState(()=>Date.now());
 useEffect(()=>{
  let alive=true,off=()=>{};
  OBR.onReady(()=>{if(alive)off=observeBossScene(value=>{if(alive){setScene(value);setClock(Date.now());}});});
  return()=>{alive=false;off();};
 },[]);
 const bosses=scene.ready&&scene.encounter?visibleEncounterBosses(scene.encounter,scene.bosses.filter(b=>b.tracked)):[];
 const intros=scene.encounter?bosses.filter(b=>bossIntroRemaining(scene.encounter!,b.profile.duration,clock)>0):[];
 const nextExpiry=scene.encounter&&intros.length?Math.min(...intros.map(b=>bossIntroRemaining(scene.encounter!,b.profile.duration,clock))):0;
 useEffect(()=>{if(nextExpiry>0){const timer=setTimeout(()=>setClock(Date.now()),nextExpiry+25);return()=>clearTimeout(timer);}},[nextExpiry,clock]);
 return <main className="boss-presentation" aria-label={t("boss.title")}>
  {intros.length>0?<div className="boss-intro" key={scene.encounter?.id}><div className="boss-intro-cards">{intros.map(b=><BossTitle key={b.id} boss={b}/>)}</div></div>:null}
  {(["top","bottom"] as const).map(position=>{
   const bars=bosses.filter(b=>b.profile.position===position&&b.profile.healthBar&&b.ratio!==undefined&&Number.isFinite(b.ratio));
   return bars.length?<div key={position} className={"boss-hud boss-hud--"+position}>{bars.map(b=><BossHealthBar key={b.id} boss={b} label={t("boss.healthBar")}/>)}</div>:null;
  })}
 </main>;
}

// The dedicated victory iframe renders a bounded, already-public snapshot.
function VictoryPresentation({event,startedAt}:{event:NonNullable<ReturnType<typeof decodeBossVictory>>["event"];startedAt:number}){
 const [elapsed]=useState(()=>Math.max(0,Date.now()-startedAt));
 const [expired,setExpired]=useState(()=>elapsed>=BOSS_VICTORY_DURATION);
 useEffect(()=>{const timer=setTimeout(()=>setExpired(true),Math.max(0,startedAt+BOSS_VICTORY_DURATION-Date.now()));return()=>clearTimeout(timer);},[startedAt]);
 return expired?null:<BossVictoryVisual event={event} elapsed={elapsed}/>;
}
export default function BossPresentation(){
 const hash=window.location.hash;
 if(hash.startsWith("#victory=")){
  const decoded=decodeBossVictory(hash);
  return decoded?<VictoryPresentation {...decoded}/>:null;
 }
 return <LiveBossPresentation/>;
}
