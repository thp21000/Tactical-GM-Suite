import OBR,{type Item,type Metadata} from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {readGameSystem,subscribeGameSystem} from "../../core/preferences/roomGameSystem";
import {subscribeSceneReady,subscribeSceneItems,subscribeSceneMetadata,subscribePlayerChange,subscribeSceneLocalItems} from "../../core/obr/sdkEvents";
import {translate} from "../../i18n/translate";
import {getTacticalTokenContextKeyFilters,isSupportedTacticalTokenItem} from "../../core/tokens/tokenEligibility";
import {ARCHITECTURE_KEY,parseArchitecture,type WallPoint} from "./architectureModel";
import {collisionSegments,reconcileCollisionMoves,sameCollisionPoint,grantSpecialMoves,consumeSpecialMoves,planTargetedMoves,grantTargetedMoves,SPECIAL_MOVE_TTL_MS,MAX_SPECIAL_MOVES,type SpecialMoveGrant,type TargetedMove,type CollisionToken,type CollisionCorrection} from "./architectureCollisionModel";
import {readVision,visionProfileKey,parseVision} from "./visionProfileModel";
import {elevationOf} from "./architectureElevationModel";
import {nativeArchitectureGate} from "./nativeArchitectureModel";
import {nativeVisionProviderConflict} from "./nativePlayerVisionModel";
import {FOG_COMPAT_KEY,parseFogCompatibility} from "./fogCompatibilityModel";
import {providerItemFingerprint} from "./visionProviderModel";
import {isPaused} from "./environmentSafetyModel";
import type {VisionSystem} from "./environmentModel";
let initialized=false;
// GM-only post-move fallback for tokens without a native attached collider,
// windows (which must not cast opaque shadows), or host-side collision bypass.
export function setupArchitectureCollisionBackground(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  let epoch=0,revision=0,sharedRevision=0,role="",identity="",system:VisionSystem|null=null;
  let meta:Metadata|null=null,shared:Item[]|null=null,local:Item[]|null=null;
  let positions=new Map<string,WallPoint>(),pending=new Map<string,CollisionCorrection>(),grants=new Map<string,SpecialMoveGrant>();
  let sceneAvailable=true,loaded=false;
  let staged:{tokens:CollisionToken[];expires:number}|null=null,relocating=false;
  let signature="",running=false,localSignature="",retry:ReturnType<typeof setTimeout>|undefined,failures=0;
  const enabled=()=>readPreferences().moduleStates[MODULE_IDS.VISION]===true;
  const tr=(key:string)=>translate(readPreferences().language,"environment.architecture."+key);
  const tracked=(i:Item)=>isSupportedTacticalTokenItem(i)&&!i.attachedTo&&!!system&&(i.layer!=="PROP"||!!parseVision(i.metadata[visionProfileKey(system)],system));
  const toToken=(i:Item):CollisionToken=>({id:i.id,position:i.position,elevation:elevationOf(readVision(i.metadata,system!))});
  const active=()=>{
   if(!sceneAvailable||!loaded||role!=="GM"||!enabled()||!meta||!shared||!local||!system||isPaused(meta))return null;
   const state=parseArchitecture(meta[ARCHITECTURE_KEY]);
   // Collision belongs to architecture, not the current observer or solar phase.
   if(!state?.native||state.collisions===false)return null;
   if(nativeArchitectureGate({enabled:true,external:parseFogCompatibility(meta[FOG_COMPAT_KEY])==="external",meta,shared,local})!=="active"||nativeVisionProviderConflict(meta,shared,local))return null;
   return state;
  };
  // A retry reads the current scene without resetting the safe-position map.
  // Never replace a newer item event with a late fallback read.
  const retryCurrent=async(ticket:number,geometry:string)=>{
   const room=OBR.room.id,current=()=>ticket===epoch&&geometry===signature&&room===OBR.room.id&&!!active();
   if(!current())return;
   const rev=sharedRevision;
   try{
    const fresh=await OBR.scene.items.getItems();
    if(!current())return;
    if(rev===sharedRevision){shared=fresh;sharedRevision++;}
    evaluate();
   }catch(error){if(current()){console.warn("[TGM collision retry read]",error);scheduleRetry();}}
  };
  const scheduleRetry=()=>{
   if(!active()||retry!==undefined||++failures>3)return;
   const ticket=epoch,geometry=signature;
   retry=setTimeout(()=>{retry=undefined;void retryCurrent(ticket,geometry);},100*failures);
  };
  const drain=async()=>{
   if(running||retry!==undefined||!pending.size)return;running=true;
   try{
    while(pending.size){
     const ticket=epoch,geometry=signature,room=OBR.room.id,batch=[...pending.values()];pending.clear();
     const current=()=>ticket===epoch&&geometry===signature&&room===OBR.room.id&&!!active();
     if(!current()||await OBR.player.getRole()!=="GM"||!current())continue;
     // Conditional updates avoid overwriting a newer movement or a deleted token.
     await OBR.scene.items.updateItems(i=>batch.some(c=>c.id===i.id),items=>{
      if(!current())return;
      for(const item of items){const c=batch.find(x=>x.id===item.id);if(c&&positions.has(item.id)&&sameCollisionPoint(item.position,c.attempted)&&sameCollisionPoint(positions.get(item.id)!,c.safe))item.position={...c.safe};}
     });
     failures=0;
    }
   }catch(error){
    console.warn("[TGM wall collision]",error);
    // Retry from the latest observed positions, never from an old batch.
    scheduleRetry();
   }
   finally{running=false;if(pending.size&&retry===undefined)void drain();}
  };
  const evaluate=()=>{
   const state=active();
   if(!state||!shared||!system){signature="";positions.clear();pending.clear();grants.clear();staged=null;return;}
   const walls=collisionSegments(state),key=JSON.stringify([system,walls]);
   if(key!==signature){signature=key;positions.clear();pending.clear();grants.clear();staged=null;}
   const tokens=shared.filter(tracked).map(toToken);
   const consumed=consumeSpecialMoves(grants,positions,tokens);grants=consumed.grants;
   const result=reconcileCollisionMoves(positions,tokens,walls,consumed.allowed);positions=result.positions;
   pending=new Map(result.corrections.map(c=>[c.id,c]));void drain();
  };
  const refresh=async()=>{
   const ticket=++epoch,room=OBR.room.id;loaded=false;staged=null;revision++;signature="";localSignature="";failures=0;if(retry!==undefined)clearTimeout(retry);retry=undefined;positions.clear();pending.clear();grants.clear();meta=null;shared=null;local=null;system=null;
   try{
    if(!sceneAvailable||!await OBR.scene.isReady()||ticket!==epoch||!sceneAvailable)return;
    const rev=revision;
    const [m,s,l,r,g]=await Promise.all([OBR.scene.getMetadata(),OBR.scene.items.getItems(),OBR.scene.local.getItems(),OBR.player.getRole(),readGameSystem()]);
    if(ticket!==epoch||room!==OBR.room.id||!sceneAvailable||!await OBR.scene.isReady()||ticket!==epoch||room!==OBR.room.id||!sceneAvailable)return;
    role=r;system=g;refreshMenu();
    if(rev===revision){meta=m;shared=s;local=l;}else{meta??=m;shared??=s;local??=l;}
    loaded=true;evaluate();
   }catch(error){if(ticket===epoch)console.warn("[TGM wall collision setup]",error);}
  };
  // Context action lives in this very background instance, so no broadcast
  // or shared token flag can be used to manufacture a bypass.
  const menuId="fr.quentin.tactical-gm-suite/vision/specialMove",stageId=menuId+"/select",destinationId=menuId+"/destination";
  let menuState="",menuQueue=Promise.resolve();
  const refreshMenu=()=>{
   menuQueue=menuQueue.catch(()=>undefined).then(async()=>{
    const wanted=role==="GM"&&enabled()?readPreferences().language:"off";
    if(wanted===menuState)return;
    await Promise.all([menuId,stageId,destinationId].map(id=>OBR.contextMenu.remove(id).catch(()=>undefined)));menuState="";
    if(wanted!=="off")await OBR.contextMenu.create({
     id:menuId,icons:[{icon:new URL("icon.svg",window.location.href).href,label:tr("specialMove"),filter:{min:1,roles:["GM"],every:getTacticalTokenContextKeyFilters()}}],
     onClick:async context=>{
      const ticket=epoch,room=OBR.room.id,geometry=signature,current=()=>ticket===epoch&&room===OBR.room.id&&geometry===signature&&!!active();
      try{
       if(!current()||await OBR.player.getRole()!=="GM"||!current()){await OBR.notification.show(tr("specialMoveUnavailable"),"INFO");return;}
       const ids=new Set(context.items.map(i=>i.id));
       if(ids.size>MAX_SPECIAL_MOVES){await OBR.notification.show(tr("specialMoveLimit"),"INFO");return;}
       const items=await OBR.scene.items.getItems(i=>ids.has(i.id));
       if(!current())return;
       const eligible=items.filter(i=>tracked(i)&&positions.has(i.id)&&sameCollisionPoint(positions.get(i.id)!,i.position)&&!pending.has(i.id)).map(toToken);
       if(eligible.length!==ids.size||!eligible.length){await OBR.notification.show(tr("specialMoveUnavailable"),"INFO");return;}
       // All selected tokens must fit the bounded grant budget.
       const result=grantSpecialMoves(grants,eligible);
       if(result.count!==eligible.length){await OBR.notification.show(tr("specialMoveLimit"),"INFO");return;}
       grants=result.grants;
       await OBR.notification.show(tr("specialMoveReady"),"SUCCESS");
      }catch{if(current())await OBR.notification.show(tr("specialMoveUnavailable"),"ERROR").catch(()=>undefined);}
     }
    });
    if(wanted!=="off"){
     const icon=new URL("icon.svg",window.location.href).href;
     const scope=()=>{const ticket=epoch,room=OBR.room.id,geometry=signature;return ()=>ticket===epoch&&room===OBR.room.id&&geometry===signature&&!!active();};
     const notify=(key:string,kind:"INFO"|"SUCCESS"|"ERROR"="INFO")=>OBR.notification.show(tr(key),kind);
     const validOrigin=(i:Item)=>tracked(i)&&positions.has(i.id)&&sameCollisionPoint(positions.get(i.id)!,i.position)&&!pending.has(i.id);
     await OBR.contextMenu.create({id:stageId,icons:[{icon,label:tr("relocationSelect"),filter:{min:1,roles:["GM"],every:getTacticalTokenContextKeyFilters()}}],onClick:async context=>{
      const current=scope();staged=null;
      try{
       if(!current()||running||relocating||await OBR.player.getRole()!=="GM"||!current())return void await notify("specialMoveUnavailable");
       const ids=[...new Set(context.items.map(i=>i.id))];
       if(!ids.length||ids.length>MAX_SPECIAL_MOVES)return void await notify("specialMoveLimit");
       const items=await OBR.scene.items.getItems(i=>ids.includes(i.id));
       if(!current()||running||relocating)return;
       const ordered=ids.map(id=>items.find(i=>i.id===id));
       if(ordered.some(i=>!i||!validOrigin(i)))return void await notify("specialMoveUnavailable");
       staged={tokens:ordered.map(i=>{const t=toToken(i!);return {...t,position:{...t.position}};}),expires:Date.now()+SPECIAL_MOVE_TTL_MS};
       await notify("relocationSelected","SUCCESS");
      }catch{if(current())await notify("specialMoveUnavailable","ERROR").catch(()=>undefined);}
     }});
     await OBR.contextMenu.create({id:destinationId,icons:[{icon,label:tr("relocationDestination"),filter:{min:1,roles:["GM"],every:getTacticalTokenContextKeyFilters()}}],onClick:async context=>{
      if(relocating)return;
      const selection=staged;staged=null;const current=scope();
      if(!selection||selection.expires<=Date.now()||!current()||running||context.items.length!==1)return void await notify("relocationUnavailable");
      const targetId=context.items[0].id,ids=selection.tokens.map(t=>t.id);
      if(ids.includes(targetId))return void await notify("relocationUnavailable");
      relocating=true;let issued:TargetedMove[]=[];
      try{
       if(await OBR.player.getRole()!=="GM"||!current())return;
       // Read and change all selected items in the same SDK update callback.
       // Do not move a token if any origin/destination became stale.
       let applied=0;
       await OBR.scene.items.updateItems(i=>ids.includes(i.id)||i.id===targetId,items=>{
        if(!current()||running||selection.expires<=Date.now())return;
        const dest=items.find(i=>i.id===targetId);
        if(!dest||!isSupportedTacticalTokenItem(dest)||dest.attachedTo)return;
        const sources=selection.tokens.map(t=>items.find(i=>i.id===t.id&&validOrigin(i)&&sameCollisionPoint(i.position,t.position)));
        if(sources.some(i=>!i))return;
        const moves=planTargetedMoves(selection.tokens,dest.position),next=grantTargetedMoves(grants,moves);
        if(!next||moves.length!==sources.length)return;
        grants=next;issued=moves;
        for(let i=0;i<sources.length;i++){sources[i]!.position={...moves[i].destination};applied++;}
       });
       if(!current())return;
       if(applied!==ids.length){await notify("relocationUnavailable");return;}
       // The next scene event consumes the exact-destination grants. No shared
       // marker and no blanket collision disable is needed.
       await notify("relocationRequested","SUCCESS");
      }catch{
       if(current()){for(const m of issued){const g=grants.get(m.id);if(g?.destination&&sameCollisionPoint(g.destination,m.destination)&&sameCollisionPoint(g.origin,m.origin))grants.delete(m.id);}await notify("relocationUnavailable","ERROR").catch(()=>undefined);}
      }finally{relocating=false;}
     }});
    }
    menuState=wanted;
   }).catch(()=>undefined);
  };
  subscribeSceneReady(ready=>{sceneAvailable=ready;void refresh();});
  subscribeSceneMetadata(m=>{if(!sceneAvailable)return;revision++;meta=m;if(loaded)evaluate();});
  subscribeSceneItems(items=>{if(!sceneAvailable)return;revision++;sharedRevision++;shared=items;if(loaded)evaluate();});
  subscribeSceneLocalItems(items=>{if(!sceneAvailable)return;revision++;local=items;const next=providerItemFingerprint(items);if(next!==localSignature){localSignature=next;if(loaded)evaluate();}});
  subscribePlayerChange(p=>{const key=p.id+"/"+p.role;if(identity!==key){identity=key;role=p.role;refreshMenu();void refresh();}});
  subscribeGameSystem(()=>void refresh());
  window.addEventListener("storage",e=>{if(e.key===null||e.key===STORAGE_KEYS.PREFERENCES){refreshMenu();void refresh();}});
  void refresh();
 });
}
