import {FX_EVENT_KEY,parseEvent,eventReserved} from "./environmentFxModel";
import {isPaused} from "./environmentSafetyModel";
import {commitEnvironmentScene} from "./environmentSceneWrite";
import OBR from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribeSceneReady,subscribeSceneMetadata,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {jsonBytes,ROOM_LIMIT_BYTES} from "../../core/storage/roomBudget";
import {observeBossScene,type BossScene} from "../boss/bossScene";
import {bossIntroRemaining,visibleEncounterBosses} from "../boss/bossModel";
import {createBossVictoryObserver,BOSS_VICTORY_DURATION} from "../boss/bossVictory";
import {isCombatActive} from "../initiative/services/initiativeEncounter";
import {tavernActiveKey} from "../tavern/tavernDialogueModel";
import {tavernStorageKey} from "../tavern/tavernModel";
import {readTaverns} from "../tavern/tavernStorage";
import {BUILTIN_AMBIENCES,ambienceLibraryKey,equalCanonical} from "./ambienceModel";
import {readAmbiences} from "./ambienceService";
import {CONTEXT_CONFIG_KEY,CONTEXT_ACTIVE_KEY,CONTEXT_LEASE,CONTEXT_RENEW,parseContextConfig,parseContextActive,chooseContext,contextTimeline,planContextEvent,contextEventPlayback,type ContextEventState,type ContextActive} from "./contextAmbienceModel";
let initialized=false;
export function setupContextAmbienceBackground(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  let epoch=0,revision=0,seen="",signalSeen="",snapshot:BossScene|null=null,timeline:ReturnType<typeof contextTimeline>|null=null;
  let observeVictory=createBossVictoryObserver(),eventState:ContextEventState|null=null;
  let dirty=false,running=false,timer:ReturnType<typeof setTimeout>|undefined,tick:ReturnType<typeof setTimeout>|undefined;
  const schedule=()=>{
   revision++;dirty=true;if(tick!==undefined)clearTimeout(tick);tick=undefined;
   if(running||timer!==undefined)return;
   timer=setTimeout(()=>{timer=undefined;void flush();},100);
  };
  const flush=async()=>{
   if(running||!dirty)return;dirty=false;running=true;
   const scene=epoch,room=OBR.room.id,request=revision,current=()=>scene===epoch&&room===OBR.room.id&&request===revision;
   try{
    if(!await OBR.scene.isReady()||!current())return;
    const [role,self]=await Promise.all([OBR.player.getRole(),OBR.player.getId()]);
    if(!current())return;
    if(role!=="GM"){eventState=null;return;}
    const meta=await OBR.scene.getMetadata();if(!current())return;
    const config=parseContextConfig(meta[CONTEXT_CONFIG_KEY]),previous=parseContextActive(meta[CONTEXT_ACTIVE_KEY]);
    if(!config||config.owner!==self){eventState=null;return;}
    const prefs=readPreferences().moduleStates,now=Date.now();
    const encounter=snapshot?.ready?snapshot.encounter:null,combat=!!encounter&&isCombatActive(encounter)&&prefs[MODULE_IDS.INITIATIVE]===true;
    const bosses=combat&&encounter&&prefs[MODULE_IDS.BOSS]===true?visibleEncounterBosses(encounter,snapshot!.bosses.filter(b=>b.tracked)):[];
    const introUntil=encounter&&bosses.length?now+Math.max(0,...bosses.map(b=>bossIntroRemaining(encounter,b.profile.duration,now))):0;
    const tavern=!!config.tavernId&&prefs[MODULE_IDS.TAVERN]===true&&localStorage.getItem(tavernActiveKey(room))===config.tavernId&&readTaverns(room).establishments.some(t=>t.id===config.tavernId);
    const signals={combat,boss:bosses.length>0,introUntil,victoryUntil:prefs[MODULE_IDS.BOSS]&&prefs[MODULE_IDS.INITIATIVE]?timeline?.victoryUntil??0:0,combatEndUntil:prefs[MODULE_IDS.INITIATIVE]?timeline?.combatEndUntil??0:0,tavern};
    const enabled=prefs[MODULE_IDS.ENVIRONMENT]===true;
    if(enabled&&snapshot?.ready&&config.events){
     const planned=planContextEvent(eventState,config,signals,now);eventState=planned.state;
     const steps=planned.slot?config.events[planned.slot]:undefined,existing=parseEvent(meta[FX_EVENT_KEY]);
     if(steps&&!isPaused(meta)&&!eventReserved(existing,now)){
      const event=contextEventPlayback(steps,crypto.randomUUID(),Date.now());
      if(event)await commitEnvironmentScene({[CONTEXT_CONFIG_KEY]:meta[CONTEXT_CONFIG_KEY],[FX_EVENT_KEY]:meta[FX_EVENT_KEY]},{[FX_EVENT_KEY]:event},current,fresh=>!isPaused(fresh)&&!eventReserved(parseEvent(fresh[FX_EVENT_KEY]),Date.now()));
      if(!current())return;
     }
    }else eventState=null;
    const selection=enabled?chooseContext(config,signals,[...BUILTIN_AMBIENCES,...readAmbiences(room).presets],now):null;
    const next:ContextActive|null=selection?{v:1,owner:self,revision:config.revision,slot:selection.slot,...selection.visual,expiresAt:Math.min(now+CONTEXT_LEASE,selection.boundary)}:null;
    const same=previous&&next&&previous.owner===next.owner&&previous.revision===next.revision&&previous.slot===next.slot&&equalCanonical(previous.weather,next.weather)&&equalCanonical(previous.solar,next.solar)&&previous.ambient===next.ambient;
    const keep=!!same&&previous!.expiresAt>now&&((Number.isFinite(selection?.boundary)&&Math.abs(previous!.expiresAt-next!.expiresAt)<500)||previous!.expiresAt-now>CONTEXT_LEASE-CONTEXT_RENEW);
    if((next&&!keep)||(!next&&previous)){
     if(await OBR.player.getRole()!=="GM"||!current())return;
     const fresh=await OBR.scene.getMetadata();
     if(!current()||!equalCanonical(fresh[CONTEXT_CONFIG_KEY],meta[CONTEXT_CONFIG_KEY])||!equalCanonical(fresh[CONTEXT_ACTIVE_KEY],meta[CONTEXT_ACTIVE_KEY])){if(current())schedule();return;}
     const changes={[CONTEXT_ACTIVE_KEY]:next??{v:1}};
     if(jsonBytes({...fresh,...changes})>=ROOM_LIMIT_BYTES)throw Error("sceneQuota");
     if(!await commitEnvironmentScene({[CONTEXT_CONFIG_KEY]:meta[CONTEXT_CONFIG_KEY],[CONTEXT_ACTIVE_KEY]:meta[CONTEXT_ACTIVE_KEY]},changes,current)){if(current())schedule();return;}if(!current())return;
    }
    // Even an event-only configuration must observe short-lived signals falling
    // back to false, so a later distinct rising edge is not lost.
    const cueBoundary=enabled&&config.events?Math.min(...[signals.introUntil,signals.victoryUntil,signals.combatEndUntil].filter(n=>n>now)):Infinity;
    if(selection||Number.isFinite(cueBoundary)){
     const boundary=Math.min(selection?.boundary??Infinity,cueBoundary);
     const remaining=keep?previous!.expiresAt-Date.now()-(Number.isFinite(selection?.boundary)?0:CONTEXT_LEASE-CONTEXT_RENEW):CONTEXT_RENEW;
     const delay=Math.max(50,Math.min(CONTEXT_RENEW,remaining,boundary-Date.now()+20));
     tick=setTimeout(()=>{tick=undefined;if(current())schedule();},delay);
    }
   }catch(error){console.warn("[TGM contextual ambience]",error);}
   finally{running=false;if(dirty&&timer===undefined)timer=setTimeout(()=>{timer=undefined;void flush();},100);}
  };
  subscribeSceneReady(()=>{epoch++;seen="";signalSeen="";snapshot=null;timeline=null;eventState=null;observeVictory=createBossVictoryObserver();schedule();});
  observeBossScene(value=>{
   const now=Date.now();snapshot=value;
   const victories=observeVictory(value);
   const encounter=value.ready?value.encounter:null;
   if(!encounter){timeline=null;}else timeline=contextTimeline(timeline,JSON.stringify([encounter.id,encounter.createdAt]),isCombatActive(encounter),victories.length>0,now,BOSS_VICTORY_DURATION);
   const bossIds=encounter?visibleEncounterBosses(encounter,value.bosses.filter(b=>b.tracked)).map(b=>[b.id,b.profile.duration]):[];
   const signature=JSON.stringify([value.ready,timeline,bossIds]);
   if(signature!==signalSeen){signalSeen=signature;schedule();}
  });
  subscribeSceneMetadata(meta=>{const next=JSON.stringify(meta[CONTEXT_CONFIG_KEY]??null);if(next!==seen){seen=next;schedule();}});
  let role:string|undefined;
  subscribePlayerChange(p=>{if(role!==p.role){role=p.role;timeline=null;eventState=null;observeVictory=createBossVictoryObserver();schedule();}});
  window.addEventListener("storage",e=>{const room=OBR.room.id;if(e.key===null||[STORAGE_KEYS.PREFERENCES,tavernActiveKey(room),tavernStorageKey(room),ambienceLibraryKey(room)].includes(e.key))schedule();});
  schedule();
 });
}
