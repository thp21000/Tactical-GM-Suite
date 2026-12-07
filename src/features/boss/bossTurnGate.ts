import {BOSS_VICTORY_TURN_DELAY} from "./bossVictory.ts";
// Local to the background iframe. No room writes, network or persistent state.
export function createBossTurnGate(){
 let playing=false,until=0;
 return {
  begin(){playing=true;until=0;},
  finish(now=Date.now()){playing=false;until=now+BOSS_VICTORY_TURN_DELAY;},
  reset(){playing=false;until=0;},
  blocked(now=Date.now()){return playing||(until>0&&now<until);}
 };
}
const gate=createBossTurnGate();
export const beginBossVictoryGate=gate.begin;
export const finishBossVictoryGate=gate.finish;
export const resetBossVictoryGate=gate.reset;
export async function waitForBossVictoryGate(current:()=>boolean){
 // Give scene and room subscriptions a brief opportunity to settle in either order.
 await new Promise<void>(resolve=>setTimeout(resolve,200));
 while(current()&&gate.blocked())await new Promise<void>(resolve=>setTimeout(resolve,100));
}
