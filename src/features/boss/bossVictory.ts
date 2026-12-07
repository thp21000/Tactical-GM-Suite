import {isCombatActive} from "../initiative/services/initiativeEncounter.ts";
import {defeatedForRules} from "../initiative/services/initiativeHealth.ts";
import {normalizeBossProfile,safeBossImage,type BossCandidate} from "./bossModel.ts";
import type {BossScene} from "./bossScene";
export const BOSS_VICTORY_MODAL_ID="fr.quentin.tactical-gm-suite/boss-victory";
export const BOSS_VICTORY_DURATION=4000;
export const BOSS_VICTORY_TURN_DELAY=2500;
export type BossVictory={boss:BossCandidate;previousRatio?:number};
const finiteRatio=(value:unknown):value is number=>typeof value==="number"&&Number.isFinite(value)&&value>=0&&value<=1;
// Baseline first snapshot; only a previously public, living boss can win a victory.
export function createBossVictoryObserver(){
 let key:string|undefined;
 let previous=new Map<string,BossCandidate>();
 let announced=new Set<string>();
 let endedAt:number|undefined;
 let policies=new Map<string,Parameters<typeof defeatedForRules>[3]>();
 return (scene:BossScene,now=Date.now()):BossVictory[]=>{
  const encounter=scene.encounter;
  if(!scene.ready||!encounter){key=undefined;previous.clear();announced.clear();policies.clear();endedAt=undefined;return [];}
  const nextKey=JSON.stringify([encounter.id,encounter.createdAt]);
  const same=nextKey===key;
  if(!same){previous.clear();announced.clear();policies.clear();key=nextKey;endedAt=undefined;}
  if(!isCombatActive(encounter)){
   // endCombat removes defeated participants atomically. Scene HP and room
   // notifications can arrive in either order; accept a short bounded window.
   endedAt??=now;
   const victories:BossVictory[]=[];
   if(same&&now-endedAt<=1000){
    const retained=new Set(encounter.participants.map(p=>p.sourceItemId));
    for(const item of scene.bosses){
     const prior=previous.get(item.id);
     if(!prior||retained.has(item.id)||!item.visible||!item.tracked||announced.has(item.id))continue;
     if(!defeatedForRules(item.ratio===0,"enemy",encounter.rulesSystem??"PF2E",policies.get(item.id)))continue;
     announced.add(item.id);previous.delete(item.id);
     victories.push({boss:{...prior,ratio:0},previousRatio:finiteRatio(prior.ratio)?prior.ratio:undefined});
    }
    for(const id of retained)if(id)previous.delete(id);
   }else{previous.clear();policies.clear();}
   return victories;
  }
  endedAt=undefined;
  const participants=new Map(encounter.participants.map(p=>[p.sourceItemId,p]));
  const next=new Map<string,BossCandidate>();
  const victories:BossVictory[]=[];
  for(const item of scene.bosses){
   const p=participants.get(item.id);
   if(!item.visible||!item.tracked||!p||!p.isActive||p.isHiddenFromPlayers)continue;
   const boss:BossCandidate={id:item.id,visible:true,profile:item.profile,image:item.image,ratio:item.ratio};
   const defeated=p.isDefeated||defeatedForRules(item.ratio===0,"enemy",encounter.rulesSystem??"PF2E",p.dndZeroPolicy);
   if(!defeated){next.set(item.id,boss);policies.set(item.id,p.dndZeroPolicy);continue;}
   const prior=previous.get(item.id);
   if(same&&prior&&!announced.has(item.id)){
    announced.add(item.id);
    victories.push({boss:{...boss,ratio:0},previousRatio:finiteRatio(prior.ratio)?prior.ratio:undefined});
   }
  }
  previous=next;
  for(const id of policies.keys())if(!next.has(id))policies.delete(id);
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
