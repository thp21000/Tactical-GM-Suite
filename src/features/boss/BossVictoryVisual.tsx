import type {CSSProperties} from "react";
import {useI18n} from "../../i18n";
import {BossPortrait} from "./BossVisual";
import {bossVictoryPhase,type BossVictory} from "./bossVictory";
import "./boss.css";
const particles=Array.from({length:16},(_,i)=>{
 const angle=i*Math.PI*2/16,radius=85+(i%4)*28;
 return {"--spark-x":Math.round(Math.cos(angle)*radius)+"px","--spark-y":Math.round(Math.sin(angle)*radius)+"px"} as CSSProperties;
});
export function BossVictoryVisual({event,elapsed}:{event:BossVictory;elapsed:number}){
 const {t}=useI18n(),{boss,previousRatio}=event;
 const profile=boss.profile,phase=bossVictoryPhase(elapsed);
 const style={"--boss-accent":profile.accent,"--victory-health":((previousRatio??0)*100)+"%"} as CSSProperties;
 return <main className="boss-victory" data-style={profile.style} data-phase={phase} style={style} role="status" aria-label={t("boss.victory")+" – "+profile.name}>
  <div className="boss-victory-band">
   {phase!=="announce"?<div className="boss-victory-portrait" aria-hidden="true"><div className="boss-victory-ring"/><BossPortrait image={boss.image}/>{phase==="dissolve"?particles.map((particle,i)=><span key={i} className="boss-victory-spark" style={particle}/>):null}</div>:null}
   {phase==="announce"?<div className="boss-victory-copy"><div className="boss-victory-name">{profile.name}</div><div className="boss-victory-line"/><div className="boss-victory-label">{t("boss.victory")}</div><div className="boss-victory-line"/>
    {profile.healthBar&&profile.healthMode==="bar"&&previousRatio!==undefined?<div className="boss-victory-meter boss-health-track" aria-hidden="true"><div className="boss-health-fill"/></div>:null}
    {profile.healthBar&&profile.healthMode==="text"?<div className="boss-health-status" data-health="defeated">{t("initiative.health.defeated")}</div>:null}
   </div>:null}
   {phase!=="announce"&&profile.healthBar&&profile.healthMode==="bar"&&previousRatio!==undefined?<div className="boss-victory-meter boss-health-track" aria-hidden="true"><div className="boss-health-fill"/></div>:null}
  </div>
 </main>;
}
