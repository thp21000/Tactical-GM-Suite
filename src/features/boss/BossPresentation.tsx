import {useEffect,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {useI18n} from "../../i18n";
import {observeBossScene,type BossScene} from "./bossScene";
import {bossIntroRemaining,visibleEncounterBosses} from "./bossModel";
import {BossTitle,BossHealthBar} from "./BossVisual";
export default function BossPresentation(){
 const {t}=useI18n();
 const [scene,setScene]=useState<BossScene>({ready:false,encounter:null,bosses:[]});
 const [clock,setClock]=useState(()=>Date.now());
 useEffect(()=>{
  let alive=true,off=()=>{};
  document.body.classList.add("boss-presentation-host");
  OBR.onReady(()=>{if(alive)off=observeBossScene(value=>{if(alive){setScene(value);setClock(Date.now());}});});
  return()=>{alive=false;off();document.body.classList.remove("boss-presentation-host");};
 },[]);
 const bosses=scene.ready&&scene.encounter?visibleEncounterBosses(scene.encounter,scene.bosses.filter(b=>b.tracked)):[];
 const intros=scene.encounter?bosses.filter(b=>bossIntroRemaining(scene.encounter!,b.profile.duration,clock)>0):[];
 const nextExpiry=scene.encounter&&intros.length?Math.min(...intros.map(b=>bossIntroRemaining(scene.encounter!,b.profile.duration,clock))):0;
 useEffect(()=>{if(nextExpiry>0){const timer=setTimeout(()=>setClock(Date.now()),nextExpiry+25);return()=>clearTimeout(timer);}},[nextExpiry,clock]);
 return <main className="boss-presentation" aria-label={t("boss.title")}>
  {intros.length>0?<div className="boss-intro" key={scene.encounter?.id}><div className="boss-intro-cards">{intros.map(b=><BossTitle key={b.id} boss={b}/>)}</div></div>:null}
  {(["top","bottom"] as const).map(position=><div key={position} className={"boss-hud boss-hud--"+position}>{bosses.filter(b=>b.profile.position===position).map(b=><BossHealthBar key={b.id} boss={b} label={t("boss.healthBar")}/>)}</div>)}
 </main>;
}
