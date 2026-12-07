import type {CSSProperties} from "react";
import {useI18n} from "../../i18n";
import type {BossVictory} from "./bossVictory";
import "./boss.css";
export function BossVictoryVisual({event,elapsed}:{event:BossVictory;elapsed:number}){
 const {t}=useI18n(),profile=event.boss.profile;
 const style={"--boss-accent":profile.accent,"--victory-delay":-elapsed+"ms"} as CSSProperties;
 return <main className="boss-victory" data-style={profile.style} style={style} role="status" aria-label={t("boss.victoryLead")+" "+profile.name+(profile.subtitle?", "+profile.subtitle:"")}>
  <div className="boss-victory-band">
   <div className="boss-victory-copy">
    <div className="boss-victory-lead">{t("boss.victoryLead")}</div>
    <div className="boss-victory-line"/>
    <div className="boss-victory-name">{profile.name}</div>
    {profile.subtitle?<div className="boss-victory-subtitle">{profile.subtitle}</div>:null}
    <div className="boss-victory-line"/>
   </div>
  </div>
 </main>;
}
