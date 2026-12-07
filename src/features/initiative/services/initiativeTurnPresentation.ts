import {BOSS_KEY,bossIntroRemaining,visibleEncounterBosses} from "../../boss/bossModel";
import {sceneBosses} from "../../boss/bossScene";
import {waitForBossVictoryGate} from "../../boss/bossTurnGate";
import {watchLocalModule} from "../../../core/modules/localModuleBackground";
import {subscribeSceneReady} from "../../../core/obr/sdkEvents";
import {translate} from "../../../i18n/translate";
import OBR,{type Item} from "@owlbear-rodeo/sdk";
import {EXTENSION_ID,MODULE_IDS} from "../../../core/constants/ids";
import {readPreferences} from "../../../core/storage/preferences";
import {isSupportedTacticalTokenItem} from "../../../core/tokens/tokenEligibility";
import {activeParticipant} from "./initiativeEncounter";
import {readInitiativeState,subscribeToInitiativeState} from "./initiativeStorage";
import {canPresentTurn,centeredViewportPosition,initiativeTurnKey} from "./initiativeTurnPresentationModel";
import type {InitiativeEncounterState} from "../initiativeTypes";

const MODAL_ID=EXTENSION_ID+"/initiative-turn-announcement";
const DURATION=3000;

// Every room client independently consumes the shared encounter. No GM-only
// broadcast and no need to have the action panel open.
export function setupInitiativeTurnPresentation():void{
 OBR.onReady(()=>{
   // Serialize old cleanup and new announcements even across rapid toggles.
   let queue=Promise.resolve();
   const enqueue=(work:()=>Promise<void>)=>{queue=queue.catch(()=>undefined).then(work).catch(error=>{console.warn("[Initiative presentation]",error);});};
   watchLocalModule(MODULE_IDS.INITIATIVE,()=>{
   let active=true,initialized=false,previous:string|null=null,generation=0;
   let timer:ReturnType<typeof setTimeout>|undefined,opened=false;
   const close=async()=>{
     if(timer!==undefined){clearTimeout(timer);timer=undefined;}
     if(opened){await OBR.modal.close(MODAL_ID).catch(()=>undefined);opened=false;}
   };
   const update=(state:InitiativeEncounterState)=>{
     if(!active)return;
     const key=initiativeTurnKey(state);
     if(!initialized){initialized=true;previous=key;return;}
     if(key===previous)return;
     previous=key;
     const epoch=++generation;
     const participant=key?activeParticipant(state):undefined;
     const current=()=>active&&epoch===generation;
     enqueue(async()=>{
       await close();
       if(!participant||!current()||!await OBR.scene.isReady())return;
       // The cinematic owns the screen during the opening seconds; normal turn banners resume afterwards.
       if(readPreferences().moduleStates[MODULE_IDS.BOSS]&&bossIntroRemaining(state,15)>0){
         const bosses=visibleEncounterBosses(state,sceneBosses(await OBR.scene.items.getItems(item=>item.metadata[BOSS_KEY]!==undefined)).filter(b=>b.tracked));
         if(!current()||bosses.some(b=>bossIntroRemaining(state,b.profile.duration)>0))return;
       }
       // Wait before moving the camera or opening a new banner. A newer turn
       // or combat end invalidates this generation while the gate is held.
       if(readPreferences().moduleStates[MODULE_IDS.BOSS])await waitForBossVictoryGate(current);
       if(!current())return;
       const isGm=await OBR.player.getRole()==="GM";
       let item:Item|undefined;
       if(participant.sourceItemId){
         const [candidate]=await OBR.scene.items.getItems([participant.sourceItemId]);
         if(candidate&&isSupportedTacticalTokenItem(candidate))item=candidate;
       }
       if(!current())return;
       const allowed=canPresentTurn(participant,isGm,item);
       // Explicitly hidden participants must never reveal their identity or location.
       if(allowed&&item){
         try{
           const bounds=await OBR.scene.items.getItemBounds([item.id]);
           const [position,scale,width,height,screenPoint]=await Promise.all([
             OBR.viewport.getPosition(),OBR.viewport.getScale(),OBR.viewport.getWidth(),
             OBR.viewport.getHeight(),OBR.viewport.transformPoint(bounds.center)
           ]);
           const target=centeredViewportPosition(position,screenPoint,width,height);
           if(current()&&[target.x,target.y,scale].every(Number.isFinite)&&scale>0&&width>0&&height>0){
             // Do not wait for the animation to complete before showing the banner.
             void OBR.viewport.animateTo({position:target,scale}).catch(error=>console.warn("[Initiative camera]",error));
           }
         }catch(error){console.warn("[Initiative camera]",error);}
       }
       if(!current())return;
       const url=new URL(import.meta.env.BASE_URL+"initiative-turn.html",window.location.origin);
       const language=readPreferences().language;
       url.searchParams.set("lang",language);
       url.searchParams.set("lead",translate(language,allowed?"initiative.announcement.yourTurn":"initiative.announcement.hiddenTurn"));
       if(allowed)url.searchParams.set("name",participant.name);
       else url.searchParams.set("hidden","1");
       await OBR.modal.open({id:MODAL_ID,url:url.href,fullScreen:true,hideBackdrop:true,hidePaper:true,disablePointerEvents:true});
       opened=true;
       if(!current()){await close();return;}
       timer=setTimeout(()=>{if(current())enqueue(close);},DURATION);
     });
   };
   const offState=subscribeToInitiativeState(update);
   // Initial hydration establishes a baseline: refreshing or joining an existing
   // encounter must not replay a turn. A subscription received first wins.
   void readInitiativeState().then(state=>{if(!initialized)update(state);}).catch(error=>console.warn("[Initiative presentation initial state]",error));
   const offScene=subscribeSceneReady(ready=>{
     if(!ready){initialized=false;previous=null;generation++;enqueue(close);}
   });
   return ()=>{active=false;generation++;if(timer!==undefined){clearTimeout(timer);timer=undefined;}offState();offScene();enqueue(close);};
   });
 });
}
