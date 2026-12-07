import OBR from "@owlbear-rodeo/sdk";
import {MODULE_IDS} from "../../core/constants/ids";
import {watchLocalModule} from "../../core/modules/localModuleBackground";
import {BOSS_MODAL_ID,bossIntroRemaining,visibleEncounterBosses} from "./bossModel";
import {observeBossScene,type BossScene} from "./bossScene";
import {createBossIntroAudio} from "./bossIntroAudio";
import {createBossCueAudio} from "./bossCueAudio";
import {beginBossVictoryGate,finishBossVictoryGate,resetBossVictoryGate} from "./bossTurnGate";
import {createBossVictoryObserver,BOSS_VICTORY_MODAL_ID,BOSS_VICTORY_DURATION,encodeBossVictory,type BossVictory} from "./bossVictory";
export function setupBossBackground(){
 OBR.onReady(()=>{
  let queue=Promise.resolve();
  const enqueue=(work:()=>Promise<void>)=>{queue=queue.catch(()=>undefined).then(work).catch(error=>console.warn("[Boss HUD]",error));};
  // Clear a stale modal even when the local module is disabled or the scene is not ready.
  enqueue(async()=>{await OBR.modal.close(BOSS_MODAL_ID).catch(()=>undefined);});
  enqueue(async()=>{await OBR.modal.close(BOSS_VICTORY_MODAL_ID).catch(()=>undefined);});
  watchLocalModule(MODULE_IDS.BOSS,()=>{
   let active=true,opened=false,desired=false,revision=0,timer:ReturnType<typeof setTimeout>|undefined;
   const introAudio=createBossIntroAudio();
   const victoryAudio=createBossCueAudio(import.meta.env.BASE_URL+"boss-victory.mp3");
   const observeVictory=createBossVictoryObserver();
   let victoryEpoch=0,victoryPlaying=false,victoryTimer:ReturnType<typeof setTimeout>|undefined;
   let victoryEncounter:string|undefined;
   const pending:BossVictory[]=[];
   const cancelVictory=()=>{
    victoryEpoch++;pending.length=0;victoryPlaying=false;victoryAudio.stop();resetBossVictoryGate();
    if(victoryTimer!==undefined){clearTimeout(victoryTimer);victoryTimer=undefined;}
    enqueue(async()=>{await OBR.modal.close(BOSS_VICTORY_MODAL_ID).catch(()=>undefined);});
   };
   const nextVictory=()=>{
    if(!active||victoryPlaying||!pending.length)return;
    const event=pending.shift()!,epoch=victoryEpoch;
    victoryPlaying=true;
    enqueue(async()=>{
     if(!active||epoch!==victoryEpoch)return;
     const url=new URL(import.meta.env.BASE_URL,window.location.origin);
     url.searchParams.set("view","boss-presentation");url.searchParams.set("v","0.4.85");
     url.hash=encodeBossVictory(event,Date.now());
     try{
      await OBR.modal.open({id:BOSS_VICTORY_MODAL_ID,url:url.href,fullScreen:true,hideBackdrop:true,hidePaper:true,disablePointerEvents:true});
      if(!active||epoch!==victoryEpoch){await OBR.modal.close(BOSS_VICTORY_MODAL_ID).catch(()=>undefined);return;}
      // The sound is a local side effect of the accepted presentation, not an HP subscription.
      introAudio.stop();victoryAudio.play();
      victoryTimer=setTimeout(()=>{
       victoryTimer=undefined;
       enqueue(async()=>{
        if(!active||epoch!==victoryEpoch)return;
        victoryAudio.stop();
        await OBR.modal.close(BOSS_VICTORY_MODAL_ID).catch(()=>undefined);
        if(!active||epoch!==victoryEpoch)return;
        victoryPlaying=false;if(pending.length)nextVictory();else finishBossVictoryGate();
       });
      },BOSS_VICTORY_DURATION+250);
     }catch(error){if(epoch===victoryEpoch){victoryAudio.stop();victoryPlaying=false;if(pending.length)nextVictory();else finishBossVictoryGate();}throw error;}
    });
   };
   const close=async()=>{if(opened){await OBR.modal.close(BOSS_MODAL_ID).catch(()=>undefined);opened=false;}};
   const reconcile=(scene:BossScene)=>{
    if(!active)return;
    const encounterKey=scene.encounter?JSON.stringify([scene.encounter.id,scene.encounter.createdAt]):undefined;
    if(!scene.ready||encounterKey!==victoryEncounter){cancelVictory();victoryEncounter=scene.ready?encounterKey:undefined;}
    const victories=observeVictory(scene);
    if(victories.length){beginBossVictoryGate();pending.push(...victories.slice(0,Math.max(0,12-pending.length)));nextVictory();}
    if(timer!==undefined){clearTimeout(timer);timer=undefined;}
    const bosses=scene.ready&&scene.encounter?visibleEncounterBosses(scene.encounter,scene.bosses.filter(b=>b.tracked)):[];
    const remaining=scene.encounter?Math.max(0,...bosses.map(b=>bossIntroRemaining(scene.encounter!,b.profile.duration))):0;
    if(remaining>0&&scene.encounter&&!victoryPlaying&&!pending.length)introAudio.play(OBR.room.id,scene.encounter.id,scene.encounter.createdAt);
    else introAudio.stop();
    const show=bosses.some(b=>b.profile.healthBar&&b.ratio!==undefined&&Number.isFinite(b.ratio))||remaining>0;
    if(remaining>0)timer=setTimeout(()=>reconcile(scene),remaining+30);
    if(show===desired)return;
    desired=show;const generation=++revision;
    enqueue(async()=>{
     if(!active||generation!==revision)return;
     if(!desired){await close();return;}
     if(opened)return;
     const url=new URL(import.meta.env.BASE_URL,window.location.origin);url.searchParams.set("view","boss-presentation");url.searchParams.set("v","0.4.85");
     try{
      await OBR.modal.open({id:BOSS_MODAL_ID,url:url.href,fullScreen:true,hideBackdrop:true,hidePaper:true,disablePointerEvents:true});opened=true;
      if(!active||!desired)await close();
     }catch(error){desired=false;throw error;}
    });
   };
   const off=observeBossScene(reconcile);
   return ()=>{active=false;cancelVictory();introAudio.stop();revision++;if(timer!==undefined)clearTimeout(timer);off();enqueue(close);};
  });
 });
}
