import {memo,type CSSProperties,useState} from "react";
import {Crown,Cpu,Bot,Mountain,Leaf,Layers,Flame,Skull,Ghost,Eye} from "lucide-react";
import {useI18n} from "../../i18n";
import {healthState} from "../initiative/services/initiativeHealth";
import type {BossCandidate,BossStyle} from "./bossModel";
import "./boss.css";
const ornaments:Partial<Record<BossStyle,typeof Crown>>={scifi:Cpu,robot:Bot,stone:Mountain,plant:Leaf,earth:Layers,dragon:Flame,demon:Skull,ghost:Ghost,horror:Eye};
export function BossPortrait({image}:{image:string}){
 const [failed,setFailed]=useState("");
 return image&&failed!==image?<img className="boss-portrait" src={image} alt="" referrerPolicy="no-referrer" onError={()=>setFailed(image)}/>:<div className="boss-portrait boss-portrait--fallback"><Crown size={72} aria-hidden="true"/></div>;
}
export const BossTitle=memo(function BossTitle({boss}:{boss:BossCandidate}){
 const Ornament=ornaments[boss.profile.style]??Crown;
 return <article className="boss-title" data-style={boss.profile.style} style={{"--boss-accent":boss.profile.accent} as CSSProperties}>
  <BossPortrait image={boss.image}/>
  <div className="boss-title-copy"><div className="boss-ornament" aria-hidden="true"><Ornament size={24}/></div><h1>{boss.profile.name}</h1>{boss.profile.subtitle?<p>{boss.profile.subtitle}</p>:null}</div>
 </article>;
},(a,b)=>a.boss.image===b.boss.image&&a.boss.profile.name===b.boss.profile.name&&a.boss.profile.subtitle===b.boss.profile.subtitle&&a.boss.profile.style===b.boss.profile.style&&a.boss.profile.accent===b.boss.profile.accent);
export const BossHealthBar=memo(function BossHealthBar({boss,label}:{boss:BossCandidate;label:string}){
 const {t}=useI18n();
 if(!boss.profile.healthBar||boss.ratio===undefined||!Number.isFinite(boss.ratio))return null;
 const percentage=Math.max(0,Math.min(1,boss.ratio))*100;
 const health=healthState(boss.ratio,1);
 const textMode=boss.profile.healthMode==="text";
 const Ornament=ornaments[boss.profile.style]??Crown;
 return <div className="boss-health" data-style={boss.profile.style} style={{"--boss-accent":boss.profile.accent} as CSSProperties}>
  <div className="boss-health-name"><Ornament size={16} aria-hidden="true"/><strong>{boss.profile.name}</strong></div>
  {textMode?<div className="boss-health-status" data-health={health} role="status">{t("initiative.health."+health)}</div>:<div className="boss-health-track" role="progressbar" aria-label={label+" – "+boss.profile.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percentage)}><div className="boss-health-fill" style={{width:percentage+"%"}}/></div>}
 </div>;
},(a,b)=>a.label===b.label&&a.boss.ratio===b.boss.ratio&&a.boss.profile.healthBar===b.boss.profile.healthBar&&a.boss.profile.healthMode===b.boss.profile.healthMode&&a.boss.profile.name===b.boss.profile.name&&a.boss.profile.style===b.boss.profile.style&&a.boss.profile.accent===b.boss.profile.accent);
