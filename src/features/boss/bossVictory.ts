import {isCombatActive} from "../initiative/services/initiativeEncounter.ts";
import {defeatedForRules} from "../initiative/services/initiativeHealth.ts";
import {normalizeBossProfile,safeBossImage,type BossCandidate} from "./bossModel.ts";
import type {BossScene} from "./bossScene";
export const BOSS_VICTORY_MODAL_ID="fr.quentin.tactical-gm-suite/boss-victory";
export const BOSS_VICTORY_DURATION=8000;
export const BOSS_VICTORY_REVEAL=1200;
export const BOSS_VICTORY_ANNOUNCE=4000;
export function bossVictoryPhase(elapsed:number):"impact"|"dissolve"|"announce"|"done"{
 return elapsed<BOSS_VICTORY_REVEAL?"impact":elapsed<BOSS_VICTORY_ANNOUNCE?"dissolve":elapsed<BOSS_VICTORY_DURATION?"announce":"done";
}
export type BossVictory={boss:BossCandidate;previousRatio?:number};
const finiteRatio=(value:unknown):value is number=>typeof value==="number"&&Number.isFinite(value)&&value>=0&&value<=1;
// Baseline first snapshot; only a previously public, living boss can win a victory.
export function createBossVictoryObserver(){
 let key:string|undefined;
 let previous=new Map<string,BossCandidate>();
 let announced=new Set<string>();
 return (scene:BossScene):BossVictory[]=>{
  const encounter=scene.encounter;
  if(!scene.ready||!encounter||!isCombatActive(encounter)){key=undefined;previous.clear();announced.clear();return [];}
  const nextKey=JSON.stringify([encounter.id,encounter.createdAt]);
  const same=nextKey===key;
  if(!same){previous.clear();announced.clear();key=nextKey;}
  const participants=new Map(encounter.participants.map(p=>[p.sourceItemId,p]));
  const next=new Map<string,BossCandidate>();
  const victories:BossVictory[]=[];
  for(const item of scene.bosses){
   const p=participants.get(item.id);
   if(!item.visible||!item.tracked||!p||!p.isActive||p.isHiddenFromPlayers)continue;
   const boss:BossCandidate={id:item.id,visible:true,profile:item.profile,image:item.image,ratio:item.ratio};
   const defeated=p.isDefeated||defeatedForRules(item.ratio===0,"enemy",encounter.rulesSystem??"PF2E",p.dndZeroPolicy);
   if(!defeated){next.set(item.id,boss);continue;}
   const prior=previous.get(item.id);
   if(same&&prior&&!announced.has(item.id)){
    announced.add(item.id);
    victories.push({boss:{...boss,ratio:0},previousRatio:finiteRatio(prior.ratio)?prior.ratio:undefined});
   }
  }
  previous=next;
  return victories;
 };
}
export function encodeBossVictory(event:BossVictory,startedAt:number):string{
 return "victory="+encodeURIComponent(JSON.stringify({event,startedAt}));
}
export function decodeBossVictory(hash:string,now=Date.now()):{event:BossVictory;startedAt:number}|undefined{
 if(!hash.startsWith("#victory=")||hash.length>12000)return;
 try{
  const {event,startedAt}=JSON.parse(decodeURIComponent(hash.slice(9)));
  if(!Number.isFinite(startedAt)||startedAt>now+1000||now-startedAt>=BOSS_VICTORY_DURATION)return;
  const b=event?.boss,profile=normalizeBossProfile(b?.profile);
  if(!profile||typeof b.id!=="string"||b.id.length>128||!b.id||b.visible!==true||b.ratio!==0||typeof b.image!=="string"||(b.image!==""&&!safeBossImage(b.image)))return;
  if(event.previousRatio!==undefined&&!finiteRatio(event.previousRatio))return;
  return {event:{boss:{id:b.id,visible:true,profile,image:safeBossImage(b.image),ratio:0},previousRatio:event.previousRatio},startedAt};
 }catch{return;}
}
