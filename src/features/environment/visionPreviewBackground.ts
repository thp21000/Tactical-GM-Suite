import OBR,{buildPath,Command,type Item} from "@owlbear-rodeo/sdk";
import {MODULE_IDS,STORAGE_KEYS} from "../../core/constants/ids";
import {readPreferences} from "../../core/storage/preferences";
import {subscribeSceneReady,subscribeSceneItems,subscribeSceneMetadata,subscribePlayerChange} from "../../core/obr/sdkEvents";
import {readGameSystem,subscribeGameSystem} from "../../core/preferences/roomGameSystem";
import {createRenderQueue} from "./environmentRenderQueue";
import {readVisionSnapshot} from "./visionProfileService";
import {localFogSignature} from "./fogCompatibilityService";
import {createContextExpiry} from "./contextAmbienceService";
import {buildVisionPreview,parseVisionPreview,VISION_PREVIEW_KEY,VISION_PREVIEW_OWNER,type PreviewColor,type PreviewLine} from "./visionPreviewModel";
const COLORS:Record<PreviewColor,string>={field:"#489ee5",clear:"#38bc80",impaired:"#e6ad40",blocked:"#e25b61",unknown:"#9ca3af"};
type Commands=Parameters<ReturnType<typeof buildPath>["commands"]>[0];
let initialized=false;
function makeItem(line:PreviewLine,width:number):Item{
 const origin=line.points[0];
 const commands=line.points.map((p,i)=>[i===0?Command.MOVE:Command.LINE,p.x-origin.x,p.y-origin.y]) as Commands;
 return buildPath().commands(commands).position(origin).fillOpacity(0).strokeColor(COLORS[line.color]).strokeWidth(width).strokeOpacity(.9).layer("CONTROL").locked(true).disableHit(true).metadata({[VISION_PREVIEW_OWNER]:true}).build();
}
export function setupVisionPreviewBackground(){
 if(initialized||!OBR.isAvailable)return;initialized=true;
 OBR.onReady(()=>{
  let epoch=0,signature="",localSeen="",roleSeen:string|undefined,playerSeen:string|undefined;
  const request=()=>{try{return parseVisionPreview(localStorage.getItem(VISION_PREVIEW_KEY));}catch{return null;}};
  const enabled=()=>readPreferences().moduleStates[MODULE_IDS.ENVIRONMENT]===true;
  const resetRequest=()=>{try{localStorage.removeItem(VISION_PREVIEW_KEY);}catch{/* local storage unavailable */}};
  const clear=async(current:()=>boolean)=>{
   if(!current()||!await OBR.scene.isReady()||!current())return;
   const items=await OBR.scene.local.getItems(i=>i.metadata[VISION_PREVIEW_OWNER]===true);
   if(current()&&items.length)await OBR.scene.local.deleteItems(items.map(i=>i.id));
  };
  const queue=createRenderQueue(async valid=>{
   const scene=epoch,room=OBR.room.id,scope=()=>valid()&&scene===epoch&&room===OBR.room.id;
   const wanted=request();
   const current=()=>scope()&&enabled()&&JSON.stringify(request())===JSON.stringify(wanted);
   try{
    if(!scope()||!await OBR.scene.isReady()||!scope())return;
    if(!wanted||wanted.room!==room||!enabled()||await OBR.player.getRole()!=="GM"){
     signature="";await clear(scope);return;
    }
    if(!current())return;
    const system=await readGameSystem();if(!current())return;
    const snapshot=await readVisionSnapshot(system,current);if(!current())return;
    const observer=snapshot?.gm?snapshot.tokens.find(t=>t.id===wanted.token&&t.visible):undefined;
    const data=snapshot?.gm?snapshot.scene:null;
    const lines=observer&&data?buildVisionPreview({system,profile:observer.profile,observer:observer.position,observerRotation:observer.rotation,observerConditions:observer.conditions,magicalDarkness:false,...data},observer.id,snapshot!.tokens):[];
    const width=Math.max(2,Math.min(8,(data?.grid.dpi??100)*.025));
    const next=JSON.stringify([lines,width]);
    if(next===signature)return;
    signature="";await clear(scope);
    if(!current()||await OBR.player.getRole()!=="GM"||!current())return;
    if(lines.length)await OBR.scene.local.addItems(lines.map(line=>makeItem(line,width)));
    if(current())signature=next;
   }catch(error){signature="";try{await clear(scope);}catch{/* best effort */}throw error;}
  },error=>console.warn("[TGM vision preview]",error),120);
  const expiry=createContextExpiry(()=>{if(request())queue.schedule();});
  const refresh=()=>{if(request())queue.schedule();};
  const reset=()=>{epoch++;signature="";localSeen="";expiry.clear();resetRequest();queue.schedule(true);};
  subscribeSceneReady(reset);
  subscribeSceneItems(refresh);
  subscribeSceneMetadata(meta=>{if(request()){expiry.update(meta);refresh();}});
  OBR.scene.grid.onChange(refresh);
  OBR.scene.local.onChange(items=>{const next=localFogSignature(items);if(next!==localSeen){localSeen=next;refresh();}});
  subscribePlayerChange(player=>{
   const changed=roleSeen!==undefined&&(roleSeen!==player.role||playerSeen!==player.id);
   roleSeen=player.role;playerSeen=player.id;
   if(changed||player.role!=="GM"){resetRequest();signature="";queue.schedule(true);}
  });
  subscribeGameSystem(()=>{signature="";refresh();});
  window.addEventListener("storage",e=>{
   if(e.key===null||e.key===STORAGE_KEYS.PREFERENCES||e.key===VISION_PREVIEW_KEY){
    if(!enabled())resetRequest();
    signature="";queue.schedule(true);
   }
  });
  // A new background session must never revive a stale request from another scene.
  resetRequest();queue.schedule(true);
 });
}
